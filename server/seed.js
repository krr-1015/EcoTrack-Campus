import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const db=await mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/ecotrack-campus');
const userSchema=new mongoose.Schema({name:String,email:{type:String,unique:true},passwordHash:String,role:String,department:String,greenPoints:Number},{timestamps:true});
const challengeSchema=new mongoose.Schema({title:String,description:String,target:String,duration:Number,points:Number,status:String,createdBy:mongoose.Schema.Types.ObjectId},{timestamps:true});
const User=mongoose.model('User',userSchema),Challenge=mongoose.model('Challenge',challengeSchema);
const password=process.env.DEMO_PASSWORD;
if(!password||password==='replace-with-a-strong-random-password') throw new Error('Set a unique DEMO_PASSWORD in server/.env before seeding demo accounts.');
const accounts=[['Alex Morgan','student@ecotrack.demo','student','Environmental Studies',120],['Dr. Riley Green','faculty@ecotrack.demo','faculty','Campus Sustainability',0],['Campus Admin','admin@ecotrack.demo','admin','Sustainability Office',0]];
for(const [name,email,role,department,greenPoints] of accounts){const passwordHash=await bcrypt.hash(password,12);await User.findOneAndUpdate({email},{name,email,role,department,greenPoints,passwordHash},{upsert:true,returnDocument:'after',setDefaultsOnInsert:true});}
const defaults=[['Plastic-free week','Skip single-use plastics and bring your own bottle, cup, and bag.','7 days',7,100],['Greener commute','Walk, cycle, or take public transport for your campus trips.','5 trips',7,75],['Power down','Switch off lights and unplug idle devices.','5 actions',5,75],['Waste less','Sort recycling and reduce what you send to landfill.','5 actions',7,100],['Mindful water','Choose one small action each day to conserve water.','5 days',5,80],['Campus canopy','Join a campus planting or care activity.','1 event',14,125]];
for(const [title,description,target,duration,points] of defaults) await Challenge.updateOne({title},{$setOnInsert:{title,description,target,duration,points,status:'active'}},{upsert:true});
console.log('Seeded demo accounts and challenges. Use the configured DEMO_PASSWORD to sign in.');
console.log('Demo accounts: student@ecotrack.demo | faculty@ecotrack.demo | admin@ecotrack.demo');
await db.disconnect();
