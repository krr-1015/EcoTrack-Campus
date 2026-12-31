import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { GoogleGenAI } from '@google/genai';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

const app = express();
const normalizeOrigin = value => {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    if (url.pathname !== '/' || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
};
const configuredOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);
const clientOrigins = new Set([
  'https://ecotrack-campus-nine.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...configuredOrigins,
]);
app.use(cors({
  origin(origin, callback) {
    // Allow server-to-server and local health checks, plus explicitly configured browser origins.
    if (!origin || clientOrigins.has(normalizeOrigin(origin))) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  credentials: true,
  methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type', 'Accept'],
  optionsSuccessStatus: 204,
}));
app.use(express.json({ limit: '32kb' }));

const schema = mongoose.Schema;
const userSchema = new schema({ name: { type:String, required:true, trim:true }, email: { type:String, required:true, unique:true, lowercase:true, trim:true }, passwordHash: { type:String, required:true }, tokenVersion: { type:Number, default:0 }, passwordResetTokenHash: { type:String, default:undefined, select:false, index:true }, passwordResetExpiresAt: { type:Date, default:undefined, select:false }, passwordResetRequestedAt: { type:Date, default:undefined, select:false }, role: { type:String, enum:['student','faculty','admin'], default:'student' }, department: { type:String, default:'' }, greenPoints: { type:Number, default:0 } }, { timestamps:true });
const activitySchema = new schema({ user: {type:schema.Types.ObjectId, ref:'User', required:true, index:true}, category: {type:String, enum:['transport','electricity','food','waste'], required:true}, type: {type:String, required:true}, quantity: {type:Number, required:true, min:0}, unit: {type:String, required:true}, factor: {type:Number, required:true}, emissions: {type:Number, required:true}, date: {type:Date, required:true}, description: {type:String, maxlength:160, default:''}, submissionKey: {type:String, maxlength:120} }, {timestamps:true});
activitySchema.index({user:1,submissionKey:1},{unique:true,partialFilterExpression:{submissionKey:{$type:'string'}}});
const challengeSchema = new schema({ title:{type:String,required:true,trim:true}, description:{type:String,required:true,maxlength:300}, target:{type:String,required:true}, duration:{type:Number,default:7,min:1,max:90}, points:{type:Number,default:50,min:1,max:500}, status:{type:String,enum:['active','archived'],default:'active'}, createdBy:{type:schema.Types.ObjectId,ref:'User'} },{timestamps:true});
const participationSchema = new schema({ user:{type:schema.Types.ObjectId,ref:'User',required:true}, challenge:{type:schema.Types.ObjectId,ref:'Challenge',required:true}, joinedAt:{type:Date,default:Date.now}, completedAt:{type:Date,default:null}, status:{type:String,enum:['joined','completed'],default:'joined'}, rewardStatus:{type:String,enum:['pending','awarded'],default:'pending'} },{timestamps:true});
participationSchema.index({user:1,challenge:1},{unique:true});
const rewardSchema = new schema({ user:{type:schema.Types.ObjectId,ref:'User',required:true,index:true}, name:{type:String,required:true}, points:{type:Number,required:true}, source:{type:String,enum:['activity','challenge','badge'],required:true}, sourceId:{type:schema.Types.ObjectId,default:null}, awardedAt:{type:Date,default:Date.now} },{timestamps:true});
rewardSchema.index({user:1,source:1,sourceId:1},{unique:true,sparse:true});
const User=mongoose.model('User',userSchema), Activity=mongoose.model('Activity',activitySchema), Challenge=mongoose.model('Challenge',challengeSchema), Participation=mongoose.model('ChallengeParticipation',participationSchema), Reward=mongoose.model('Reward',rewardSchema);

const FACTORS={transport:{Walking:0,Bicycle:0,Bus:.089,'Public transport':.089,'Car (petrol)':.192,'Carpool (per person)':.096,'Electric scooter':.035},electricity:{'Electricity used':.42,'Lights switched off':-.12,'Device unplugged':-.04},food:{'Plant-based meal':.5,'Vegetarian meal':1.1,'Chicken meal':2.5,'Beef meal':6.5,'Local seasonal meal':.8},waste:{'Plastic avoided':-.18,'Recycling sorted':-.12,'Food waste reduced':-.35,'General waste':.45}};
const fail=(res,status,message)=>res.status(status).json({message});
const authenticate=async(req,res,next)=>{try{const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(!token)return fail(res,401,'Sign in to continue.');const payload=jwt.verify(token,process.env.JWT_SECRET);req.user=await User.findById(payload.sub).select('-passwordHash');if(!req.user||Number(payload.ver||0)!==Number(req.user.tokenVersion||0))return fail(res,401,'Session expired. Sign in again.');next();}catch{return fail(res,401,'Session expired. Sign in again.');}};
const allow=(...roles)=>(req,res,next)=>roles.includes(req.user.role)?next():fail(res,403,'You do not have access to this feature.');
const tokenFor=user=>jwt.sign({sub:user.id,role:user.role,ver:Number(user.tokenVersion||0)},process.env.JWT_SECRET,{expiresIn:'7d'});
const cleanUser=user=>({id:user.id,name:user.name,email:user.email,role:user.role,department:user.department,greenPoints:user.greenPoints,createdAt:user.createdAt});
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const geminiClient=()=>process.env.GEMINI_API_KEY?new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY}):null;
const geminiModel=()=>process.env.GEMINI_MODEL||'gemini-3.5-flash-lite';
const geminiErrorStatus=error=>Number(error?.status||error?.code||error?.httpStatus||0);
const RESET_TOKEN_TTL_MS=30*60*1000;
const RESET_COOLDOWN_MS=60*1000;
const GENERIC_RESET_MESSAGE='If an account matches this email and email delivery is available, a password reset link will arrive shortly. If you do not receive one, contact campus support.';
const resetEmailConfigured=()=>{
  const port=Number(process.env.SMTP_PORT);
  if(!process.env.SMTP_HOST||!Number.isInteger(port)||port<1||port>65535||!process.env.SMTP_USER||!process.env.SMTP_PASS||!process.env.SMTP_FROM||!process.env.PASSWORD_RESET_URL)return false;
  try{const url=new URL(process.env.PASSWORD_RESET_URL);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password;}catch{return false;}
};
let resetMailer;
const getResetMailer=()=>{
  if(!resetMailer){
    const port=Number(process.env.SMTP_PORT);
    resetMailer=nodemailer.createTransport({host:process.env.SMTP_HOST,port,secure:process.env.SMTP_SECURE==='true'||port===465,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000,logger:false,debug:false});
  }
  return resetMailer;
};

app.get('/api/health',(req,res)=>res.json({status:'ok',database:mongoose.connection.readyState===1?'connected':'disconnected'}));
app.post('/api/auth/register',asyncRoute(async(req,res)=>{const {name,email,password,role,department=''}=req.body;if(role&&role!=='student')return fail(res,403,'New accounts can register as students. Contact an administrator for another role.');if(typeof name!=='string'||!name.trim()||name.trim().length>100||typeof email!=='string'||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof password!=='string'||password.length<8||password.length>128)return fail(res,400,'Enter a name, valid email, and password between 8 and 128 characters.');const normalizedEmail=email.trim().toLowerCase();const duplicate=await User.exists({email:normalizedEmail});if(duplicate)return fail(res,409,'An account with that email already exists.');const user=await User.create({name:name.trim(),email:normalizedEmail,passwordHash:await bcrypt.hash(password,12),role:'student',department:typeof department==='string'?department.trim().slice(0,80):''});res.status(201).json({token:tokenFor(user),user:cleanUser(user)});}));
app.post('/api/auth/login',asyncRoute(async(req,res)=>{const user=await User.findOne({email:String(req.body.email||'').toLowerCase()});if(!user||!await bcrypt.compare(req.body.password||'',user.passwordHash))return fail(res,401,'Email or password is incorrect.');res.json({token:tokenFor(user),user:cleanUser(user)});}));
app.post('/api/auth/password/forgot',asyncRoute(async(req,res)=>{
  const email=String(req.body.email||'').trim().toLowerCase();
  if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail(res,400,'Enter a valid email address.');
  if(!resetEmailConfigured())return res.status(503).json({code:'PASSWORD_RECOVERY_NOT_CONFIGURED',message:'Password recovery email is not configured. Contact campus support and ask an administrator to configure SMTP settings on the server.'});
  const now=new Date(),token=crypto.randomBytes(32).toString('hex'),tokenHash=crypto.createHash('sha256').update(token).digest('hex');
  let user;
  try{
    user=await User.findOneAndUpdate(
      {email,$or:[{passwordResetRequestedAt:{$exists:false}},{passwordResetRequestedAt:{$lte:new Date(now.getTime()-RESET_COOLDOWN_MS)}}]},
      {$set:{passwordResetTokenHash:tokenHash,passwordResetExpiresAt:new Date(now.getTime()+RESET_TOKEN_TTL_MS),passwordResetRequestedAt:now}},
      {returnDocument:'after',projection:{email:1,name:1}}
    );
    if(user){
      const resetUrl=new URL(process.env.PASSWORD_RESET_URL);
      resetUrl.hash=new URLSearchParams({token}).toString();
      try {
        await getResetMailer().sendMail({
          from:process.env.SMTP_FROM,
          to:user.email,
          subject:'Reset your EcoTrack Campus password',
          text:`Hello ${user.name||'there'},\n\nUse this one-time link within 30 minutes to reset your EcoTrack Campus password:\n${resetUrl.toString()}\n\nIf you did not request this change, you can ignore this email.\n`
        });
      } catch {
        await User.updateOne({_id:user._id,passwordResetTokenHash:tokenHash},{$unset:{passwordResetTokenHash:1,passwordResetExpiresAt:1,passwordResetRequestedAt:1}}).catch(()=>{});
      }
    }
  }catch{
    if(user)await User.updateOne({_id:user._id,passwordResetTokenHash:tokenHash},{$unset:{passwordResetTokenHash:1,passwordResetExpiresAt:1,passwordResetRequestedAt:1}}).catch(()=>{});
    return res.status(202).json({message:GENERIC_RESET_MESSAGE});
  }
  res.status(202).json({message:GENERIC_RESET_MESSAGE});
}));
app.post('/api/auth/password/reset',asyncRoute(async(req,res)=>{
  const token=String(req.body.token||''),password=req.body.password;
  if(!/^[a-f0-9]{64}$/i.test(token))return fail(res,400,'This password reset link is invalid or has expired. Request a new link.');
  if(typeof password!=='string'||password.length<8||password.length>128)return fail(res,400,'Use a password between 8 and 128 characters.');
  const tokenHash=crypto.createHash('sha256').update(token).digest('hex'),now=new Date();
  let result;
  try{
    const passwordHash=await bcrypt.hash(password,12);
    result=await User.updateOne({passwordResetTokenHash:tokenHash,passwordResetExpiresAt:{$gt:now}},{$set:{passwordHash},$inc:{tokenVersion:1},$unset:{passwordResetTokenHash:1,passwordResetExpiresAt:1,passwordResetRequestedAt:1}});
  }catch{return res.status(503).json({message:'Password reset is temporarily unavailable. Please try again later.'});}
  if(result.modifiedCount!==1)return fail(res,400,'This password reset link is invalid or has expired. Request a new link.');
  res.json({message:'Your password has been updated. Sign in with your new password.'});
}));
app.get('/api/auth/profile',authenticate,(req,res)=>res.json({user:cleanUser(req.user)}));
app.patch('/api/auth/profile',authenticate,asyncRoute(async(req,res)=>{
  const {name,department}=req.body;
  if(typeof name!=='string'||!name.trim()||name.trim().length>100)return fail(res,400,'Enter a name between 1 and 100 characters.');
  if(department!==undefined&&(typeof department!=='string'||department.trim().length>80))return fail(res,400,'Department must be 80 characters or fewer.');
  req.user.name=name.trim();
  if(department!==undefined)req.user.department=department.trim();
  await req.user.save();
  res.json({user:cleanUser(req.user)});
}));
app.post('/api/auth/change-password',authenticate,asyncRoute(async(req,res)=>{
  const {currentPassword,newPassword}=req.body;
  if(typeof currentPassword!=='string'||typeof newPassword!=='string'||newPassword.length<8||newPassword.length>128)return fail(res,400,'Enter your current password and a new password between 8 and 128 characters.');
  const account=await User.findById(req.user.id);
  if(!account||!await bcrypt.compare(currentPassword,account.passwordHash))return fail(res,401,'Your current password is incorrect.');
  if(await bcrypt.compare(newPassword,account.passwordHash))return fail(res,400,'Choose a new password different from your current password.');
  account.passwordHash=await bcrypt.hash(newPassword,12);account.tokenVersion=Number(account.tokenVersion||0)+1;await account.save();
  res.json({token:tokenFor(account),user:cleanUser(account),message:'Your password has been changed. Other sessions have been signed out.'});
}));
app.post('/api/auth/logout',authenticate,asyncRoute(async(req,res)=>{await User.updateOne({_id:req.user.id},{$inc:{tokenVersion:1}});res.json({message:'You have been signed out.'});}));

app.post('/api/scanner/classify',authenticate,allow('student'),express.raw({type:['image/jpeg','image/png','image/webp'],limit:'5mb'}),asyncRoute(async(req,res)=>{
  const contentType=String(req.headers['content-type']||'').split(';')[0].toLowerCase();
  if(!['image/jpeg','image/png','image/webp'].includes(contentType))return fail(res,415,'Upload a JPEG, PNG, or WebP image.');
  if(!Buffer.isBuffer(req.body)||req.body.length===0)return fail(res,400,'Choose an image before requesting recognition.');
  const ai=geminiClient();
  if(!ai)return res.status(503).json({code:'VISION_NOT_CONFIGURED',message:'Image recognition requires setup. Add GEMINI_API_KEY to server/.env and restart the API.'});
  let outputText;
  try{
    const response=await ai.models.generateContent({
      model:geminiModel(),
      contents:[{role:'user',parts:[
        {text:'Classify the main visible waste material in the image. Choose exactly one category: plastic, paper, metal, glass, organic, or uncertain. If the image is unclear, mixed, or does not show waste, choose uncertain. Return a best-effort confidence estimate from 0 to 100; this is not a calibrated probability. Keep the explanation brief and describe visible evidence only. Respond as JSON with category, confidence as a number from 0 to 100, and explanation.'},
        {inlineData:{mimeType:contentType,data:req.body.toString('base64')}}
      ]}],
      config:{responseMimeType:'application/json',responseSchema:{type:'OBJECT',properties:{category:{type:'STRING',enum:['plastic','paper','metal','glass','organic','uncertain']},confidence:{type:'NUMBER',minimum:0,maximum:100},explanation:{type:'STRING'}},required:['category','confidence','explanation']},httpOptions:{timeout:45000}}
    });
    outputText=response.text;
  }catch(error){
    const status=geminiErrorStatus(error);
    if(error.name==='TimeoutError'||error.name==='AbortError')return res.status(504).json({message:'Image recognition timed out. Please try again.'});
    if(status===429||/RESOURCE_EXHAUSTED|rate.?limit/i.test(String(error?.message||'')))return res.status(429).json({message:'Gemini is temporarily rate limited. Please try again shortly.'});
    if(status===400||/invalid image|unsupported image|could not decode/i.test(String(error?.message||'')))return res.status(422).json({message:'The selected image could not be analyzed. Choose a valid JPEG, PNG, or WebP image.'});
    if(status===401||status===403)return res.status(503).json({message:'Gemini is not available. Check the server API configuration.'});
    return res.status(502).json({message:'The vision provider could not classify this image. Please try again later.'});
  }
  let classification;
  try{classification=JSON.parse(outputText||'');}catch{return res.status(502).json({message:'The vision provider returned an unreadable classification. Please try again.'});}
  const allowedCategories=['plastic','paper','metal','glass','organic','uncertain'];
  if(!allowedCategories.includes(classification.category)||typeof classification.explanation!=='string'||(classification.confidence!==null&&(!Number.isFinite(classification.confidence)||classification.confidence<0||classification.confidence>100)))return res.status(502).json({message:'The vision provider returned an invalid classification. Please try again.'});
  res.json({category:classification.category,confidence:classification.confidence,explanation:classification.explanation,provider:'gemini'});
}));
app.post('/api/activities',authenticate,asyncRoute(async(req,res)=>{
  const {category,type,quantity,unit,date,description='',submissionKey}=req.body;
  const q=Number(quantity);
  if(!FACTORS[category]||!(type in FACTORS[category])||!Number.isFinite(q)||q<=0||!unit||!date||new Date(date)>new Date())return fail(res,400,'Choose a supported activity and enter a positive amount and valid date.');
  const key=typeof submissionKey==='string'?submissionKey.trim():'';
  if(key.length>120)return fail(res,400,'The activity submission key is too long.');
  const factor=FACTORS[category][type],emissions=Number((q*factor).toFixed(4));
  let activity;
  try{activity=await Activity.create({user:req.user.id,category,type,quantity:q,unit,factor,emissions,date:new Date(date),description:String(description).slice(0,160),...(key?{submissionKey:key}:{})});}
  catch(error){
    if(error.code===11000&&key){const existing=await Activity.findOne({user:req.user.id,submissionKey:key});if(existing)return res.status(200).json({activity:existing,pointsAwarded:0,duplicate:true});}
    throw error;
  }
  if(emissions<=0){await User.updateOne({_id:req.user.id},{$inc:{greenPoints:5}});await Reward.create({user:req.user.id,name:`Logged ${type}`,points:5,source:'activity',sourceId:activity.id});}
  res.status(201).json({activity,pointsAwarded:emissions<=0?5:0,duplicate:false});
}));
app.get('/api/activities',authenticate,asyncRoute(async(req,res)=>{const query={user:req.user.id};if(req.query.from||req.query.to)query.date={...(req.query.from?{$gte:new Date(req.query.from)}:{}),...(req.query.to?{$lte:new Date(req.query.to)}:{})};const activities=await Activity.find(query).sort({date:-1,createdAt:-1}).limit(500);res.json({activities});}));
app.get('/api/activities/summary',authenticate,asyncRoute(async(req,res)=>{
  const userId=new mongoose.Types.ObjectId(req.user.id),now=new Date();
  const todayUtc=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
  const weekStart=new Date(todayUtc);weekStart.setUTCDate(weekStart.getUTCDate()-6);
  const monthStart=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1));
  const periodStart=weekStart<monthStart?weekStart:monthStart;
  const trendStart=new Date(todayUtc);trendStart.setUTCDate(trendStart.getUTCDate()-13);
  const tomorrowUtc=new Date(todayUtc);tomorrowUtc.setUTCDate(tomorrowUtc.getUTCDate()+1);
  const [rows,periodRows,dailyRows]=await Promise.all([
    Activity.aggregate([{$match:{user:userId}},{$group:{_id:'$category',emissions:{$sum:'$emissions'},avoidedEmissions:{$sum:{$cond:[{$lt:['$emissions',0]},{$multiply:['$emissions',-1]},0]}},count:{$sum:1}}}]),
    Activity.aggregate([{$match:{user:userId,date:{$gte:periodStart}}},{$group:{_id:null,monthlyEmissions:{$sum:{$cond:[{$gte:['$date',monthStart]},'$emissions',0]}},monthlyCount:{$sum:{$cond:[{$gte:['$date',monthStart]},1,0]}},weeklyEmissions:{$sum:{$cond:[{$gte:['$date',weekStart]},'$emissions',0]}},weeklyCount:{$sum:{$cond:[{$gte:['$date',weekStart]},1,0]}}}}]),
    Activity.aggregate([{$match:{user:userId,date:{$gte:trendStart,$lt:tomorrowUtc}}},{$group:{_id:{$dateToString:{format:'%Y-%m-%d',date:'$date',timezone:'UTC'}},emissions:{$sum:'$emissions'}}}])
  ]);
  const total=rows.reduce((s,r)=>s+r.emissions,0),period=periodRows[0]||{};
  res.json({total:Number(total.toFixed(4)),avoidedEmissions:Number(rows.reduce((s,r)=>s+r.avoidedEmissions,0).toFixed(4)),count:rows.reduce((s,r)=>s+r.count,0),weeklyEmissions:Number((period.weeklyEmissions||0).toFixed(4)),weeklyCount:period.weeklyCount||0,monthlyEmissions:Number((period.monthlyEmissions||0).toFixed(4)),monthlyCount:period.monthlyCount||0,dailyEmissions:Object.fromEntries(dailyRows.map(row=>[row._id,Number(row.emissions.toFixed(4))])),categories:Object.fromEntries(rows.map(r=>[r._id,{emissions:Number(r.emissions.toFixed(4)),count:r.count}])),factors:FACTORS,factorNote:'Illustrative prototype factors; not verified measurements.'});
}));
app.delete('/api/activities/:id',authenticate,asyncRoute(async(req,res)=>{const activity=await Activity.findOneAndDelete({_id:req.params.id,user:req.user.id});if(!activity)return fail(res,404,'Activity not found.');if(activity.emissions<=0){await User.updateOne({_id:req.user.id},{$inc:{greenPoints:-5}});await Reward.deleteOne({user:req.user.id,source:'activity',sourceId:activity.id});}res.json({deleted:true});}));

app.get('/api/challenges',authenticate,asyncRoute(async(req,res)=>{const [challenges,participations]=await Promise.all([Challenge.find({status:'active'}).sort({createdAt:-1}),Participation.find({user:req.user.id})]);const byId=new Map(participations.map(p=>[String(p.challenge),p]));res.json({challenges:challenges.map(c=>({...c.toObject(),participation:byId.get(String(c.id))||null}))});}));
app.post('/api/challenges',authenticate,allow('admin'),asyncRoute(async(req,res)=>{const {title,description,target,duration=7,points=50}=req.body;if(!title?.trim()||!description?.trim()||!target?.trim())return fail(res,400,'Title, description, and target are required.');const challenge=await Challenge.create({title:title.trim(),description:description.trim(),target:target.trim(),duration:Number(duration),points:Number(points),createdBy:req.user.id});res.status(201).json({challenge});}));
app.post('/api/challenges/:id/join',authenticate,allow('student'),asyncRoute(async(req,res)=>{const challenge=await Challenge.findOne({_id:req.params.id,status:'active'});if(!challenge)return fail(res,404,'Challenge not found.');try{const participation=await Participation.create({user:req.user.id,challenge:challenge.id});res.status(201).json({participation});}catch(e){if(e.code===11000)return fail(res,409,'You have already joined this challenge.');throw e;}}));
app.patch('/api/challenges/:id/complete',authenticate,allow('student'),asyncRoute(async(req,res)=>{
  const challenge=await Challenge.findById(req.params.id);
  if(!challenge)return fail(res,404,'Challenge not found.');
  const participation=await Participation.findOneAndUpdate(
    {user:req.user.id,challenge:req.params.id,status:'joined'},
    {$set:{status:'completed',completedAt:new Date(),rewardStatus:'awarded'}},
    {returnDocument:'after'}
  );
  if(!participation){
    const existing=await Participation.findOne({user:req.user.id,challenge:req.params.id});
    if(!existing)return fail(res,404,'Join the challenge before marking it complete.');
    return res.json({participation:existing,pointsAwarded:0});
  }
  await User.updateOne({_id:req.user.id},{$inc:{greenPoints:challenge.points}});
  await Reward.create({user:req.user.id,name:challenge.title,points:challenge.points,source:'challenge',sourceId:challenge.id});
  res.json({participation,pointsAwarded:challenge.points,selfReported:true});
}));
app.get('/api/rewards',authenticate,asyncRoute(async(req,res)=>{const history=await Reward.find({user:req.user.id}).sort({awardedAt:-1});res.json({points:req.user.greenPoints,history,badges:[{name:'Eco Beginner',points:100},{name:'Green Champion',points:300},{name:'Planet Protector',points:500}].map(b=>({...b,unlocked:req.user.greenPoints>=b.points}))});}));
app.get('/api/rewards/points',authenticate,(req,res)=>res.json({points:req.user.greenPoints}));
app.get('/api/leaderboard',authenticate,allow('student','faculty','admin'),asyncRoute(async(req,res)=>{const users=await User.find({role:'student'}).select('name department greenPoints').sort({greenPoints:-1,name:1}).limit(100);res.json({leaderboard:users.map((u,i)=>({rank:i+1,name:u.name,department:u.department,points:u.greenPoints,isMe:String(u.id)===String(req.user.id)}))});}));
app.get('/api/recommendations',authenticate,asyncRoute(async(req,res)=>{const rows=await Activity.aggregate([{$match:{user:new mongoose.Types.ObjectId(req.user.id)}},{$group:{_id:'$category',emissions:{$sum:'$emissions'}}},{$sort:{emissions:-1}}]);const guidance={transport:'Try walking, cycling, or public transport for a campus trip.',electricity:'Switch off lights and unplug idle devices when practical.',food:'Try a plant-forward meal and reduce food waste.',waste:'Choose reusable items and sort recycling.'};res.json({recommendations:rows.map(row=>({category:row._id,emissions:Number(row.emissions.toFixed(3)),suggestion:guidance[row._id]})),note:'Recommendations use a rule-based fallback.'});}));
app.post('/api/assistant/chat',authenticate,asyncRoute(async(req,res)=>{
  const question=String(req.body.message||'').trim().slice(0,1000);
  if(!question)return fail(res,400,'Write a question first.');
  const totals=await Activity.aggregate([{$match:{user:new mongoose.Types.ObjectId(req.user.id)}},{$group:{_id:'$category',emissions:{$sum:'$emissions'},count:{$sum:1}}},{$sort:{emissions:-1}}]);
  const sum=totals.reduce((s,r)=>s+r.emissions,0),top=totals[0];
  let fallbackAnswer;
  if(/footprint|carbon|emission|impact/i.test(question))fallbackAnswer=totals.length?`You have logged ${totals.reduce((s,r)=>s+r.count,0)} activities for an estimated ${sum.toFixed(2)} kg CO₂e. Your highest category is ${top._id} (${top.emissions.toFixed(2)} kg). Emissions use illustrative factors and are estimates.`:'No activities are logged yet. Track a commute, meal, or energy choice to get a personal summary.';
  else if(/transport|commut|car|bus|bike/i.test(question))fallbackAnswer='Walking and cycling have the lowest direct travel emissions. Public transport and carpooling can also reduce per-person impact. Try the Greener commute challenge.';
  else if(/food|meal|eat/i.test(question))fallbackAnswer='Plant-forward meals and reducing food waste are practical ways to lower food-related emissions. Try one plant-based campus lunch this week.';
  else if(/electric|energy|power/i.test(question))fallbackAnswer='Switch off lights and unplug idle devices where practical. The Power down challenge can help make it a habit.';
  else fallbackAnswer='Start by focusing on your largest tracked category, choose one practical change, and follow it for a week. Ask about transport, food, energy, or your footprint for a focused suggestion.';

  const ai=geminiClient();
  if(ai){
    try{
      const assistantQuestion=question.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email removed]').replace(/(?:\+?\d[\d\s().-]{7,}\d)/g,'[phone number removed]');
      const response=await ai.models.generateContent({
        model:geminiModel(),
        contents:assistantQuestion,
        config:{systemInstruction:'You are EcoTrack Campus, a concise and practical sustainability assistant for university students. Answer questions about waste, transport, food, energy, carbon literacy, and campus sustainability. Do not claim access to the student’s activities or account, and do not request personal information. Use cautious, broadly applicable guidance and acknowledge uncertainty.',httpOptions:{timeout:30000}}
      });
      const answer=String(response.text||'').trim().slice(0,4000);
      if(answer)return res.json({answer,provider:'gemini'});
    }catch(error){
      const status=geminiErrorStatus(error);
      if(status===429||/RESOURCE_EXHAUSTED|rate.?limit/i.test(String(error?.message||'')))return res.json({answer:fallbackAnswer,provider:'rule-based-fallback',fallbackReason:'rate-limited'});
      if(status===401||status===403)return res.json({answer:fallbackAnswer,provider:'rule-based-fallback',fallbackReason:'provider-unavailable'});
    }
  }
  res.json({answer:fallbackAnswer,provider:'rule-based-fallback',...(!ai?{fallbackReason:'not-configured'}:{})});
}));

app.get('/api/admin/dashboard',authenticate,allow('faculty','admin'),asyncRoute(async(req,res)=>{const [users,students,activityCount,emissions,categoryRows,completed,studentFootprints]=await Promise.all([User.countDocuments({}),User.countDocuments({role:'student'}),Activity.countDocuments(),Activity.aggregate([{$group:{_id:null,total:{$sum:'$emissions'}}}]),Activity.aggregate([{$group:{_id:'$category',emissions:{$sum:'$emissions'},count:{$sum:1}}}]),Participation.countDocuments({status:'completed'}),Activity.aggregate([{$lookup:{from:User.collection.name,localField:'user',foreignField:'_id',as:'owner'}},{$unwind:'$owner'},{$match:{'owner.role':'student'}},{$group:{_id:'$user',emissions:{$sum:'$emissions'}}}])]);const studentEmissions=studentFootprints.reduce((sum,row)=>sum+row.emissions,0);res.json({users,students,activityCount,totalEmissions:Number((emissions[0]?.total||0).toFixed(3)),averageStudentFootprint:students?Number((studentEmissions/students).toFixed(3)):0,completedChallenges:completed,categories:categoryRows,activeParticipants:studentFootprints.length});}));
app.get('/api/admin/users',authenticate,allow('admin'),asyncRoute(async(req,res)=>{const users=await User.find().select('-passwordHash').sort({createdAt:-1}).limit(500);res.json({users});}));
app.get('/api/admin/activities',authenticate,allow('faculty','admin'),asyncRoute(async(req,res)=>{const rows=await Activity.find().sort({date:-1,createdAt:-1}).limit(200).populate('user','name department role').lean();res.json({activities:rows.map(({_id,user,category,type,quantity,unit,emissions,date})=>({_id,user,category,type,quantity,unit,emissions,date}))});}));
app.patch('/api/admin/users/:id/role',authenticate,allow('admin'),asyncRoute(async(req,res)=>{if(!['student','faculty','admin'].includes(req.body.role))return fail(res,400,'Choose a valid role.');if(String(req.params.id)===String(req.user.id)&&req.body.role!=='admin')return fail(res,400,'You cannot remove your own admin access.');const user=await User.findByIdAndUpdate(req.params.id,{role:req.body.role},{returnDocument:'after'}).select('-passwordHash');if(!user)return fail(res,404,'User not found.');res.json({user:cleanUser(user)});}));
app.get('/api/admin/analytics',authenticate,allow('faculty','admin'),asyncRoute(async(req,res)=>{const [daily,categories,participation]=await Promise.all([Activity.aggregate([{$match:{date:{$gte:new Date(Date.now()-29*86400000)}}},{$group:{_id:{$dateToString:{format:'%Y-%m-%d',date:'$date'}},emissions:{$sum:'$emissions'},activities:{$sum:1}}},{$sort:{_id:1}}]),Activity.aggregate([{$group:{_id:'$category',emissions:{$sum:'$emissions'},count:{$sum:1}}}]),Participation.aggregate([{$group:{_id:'$status',count:{$sum:1}}}])]);res.json({daily,categories,participation});}));

app.use((req,res)=>fail(res,404,'API route not found.'));
app.use((err,req,res,next)=>{console.error(err);if(err.message==='Origin is not allowed by CORS.')return fail(res,403,'This origin is not allowed.');if(err.type==='entity.too.large')return fail(res,413,'Image file must be 5 MB or smaller.');if(err.name==='ValidationError'||err.name==='CastError')return fail(res,400,'Please check the submitted values.');if(err.code===11000)return fail(res,409,'That record already exists.');res.status(500).json({message:process.env.NODE_ENV==='production'?'Something went wrong.':'Server error. Check the API logs.'});});

const PORT = process.env.PORT || 5000;
if(!process.env.JWT_SECRET&&!process.env.VERCEL){console.error('JWT_SECRET is required. Copy .env.example to .env and set a secret.');process.exit(1);}
const mongoUri=process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/ecotrack-campus';
const mongoFailureCategory=error=>{
  const errors=[error,error?.cause].filter(Boolean);
  const codes=errors.map(item=>String(item.code||'').toUpperCase());
  const names=errors.map(item=>String(item.name||''));
  const messages=errors.map(item=>String(item.message||'')).join(' ');
  if(!process.env.MONGODB_URI)return 'configuration: MONGODB_URI is unset; local fallback URI was selected';
  if(codes.some(code=>['ENOTFOUND','EAI_AGAIN','ECONNREFUSED','ECONNRESET'].includes(code))||/getaddrinfo|could not connect to any servers/i.test(messages))return 'DNS or network connectivity';
  if(codes.some(code=>['18','AUTHENTICATION_FAILED'].includes(code))||/authentication failed|auth failed|bad auth/i.test(messages))return 'authentication';
  if(names.some(name=>/MongoParseError/i.test(name))||/invalid connection string|connection string/i.test(messages))return 'URI formatting';
  if(codes.some(code=>['ETIMEDOUT','ETIMEOUT'].includes(code))||names.some(name=>/MongoServerSelectionError/i.test(name))||/timed out|server selection/i.test(messages))return 'timeout or server selection';
  return 'other MongoDB connection error';
};
let dbPromise;
const connectDb = () => {
  if (!dbPromise) {
    dbPromise = mongoose.connect(mongoUri).then(() => Activity.createIndexes());
    dbPromise.catch(() => { dbPromise = null; });
  }
  return dbPromise;
};

const logDbFailure = (error) => console.error('MongoDB connection failed:', {
  category: mongoFailureCategory(error),
  uriConfigured: Boolean(process.env.MONGODB_URI),
  name: error?.name,
  message: String(error?.message || '').replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, '[uri hidden]')
});

// Local run: start the server normally
if (!process.env.VERCEL) {
  connectDb()
    .then(() => app.listen(PORT, '0.0.0.0', () => console.log(`EcoTrack API listening on 0.0.0.0:${PORT}`)))
    .catch((error) => { logDbFailure(error); process.exit(1); });
}

// Vercel: export a handler that connects to the database, then runs the app
export default async function handler(req, res) {
  if (!process.env.JWT_SECRET || !process.env.MONGODB_URI || !process.env.CLIENT_ORIGIN) {
    console.error('Vercel API requires JWT_SECRET, MONGODB_URI, and CLIENT_ORIGIN.');
    return res.status(500).json({ message: 'API configuration is incomplete.' });
  }
  try {
    await connectDb();
  } catch (error) {
    logDbFailure(error);
    return res.status(500).json({ message: 'Database connection failed' });
  }
  return app(req, res);
}

export { app };
