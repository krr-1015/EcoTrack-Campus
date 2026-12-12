const challengeList = [
  { id: 1, title: "Plastic-Free Week", points: 100, icon: "♻️" },
  { id: 2, title: "Green Commuter", points: 75, icon: "🚲" },
  { id: 3, title: "Save Electricity", points: 75, icon: "💡" },
  { id: 4, title: "Waste Warrior", points: 100, icon: "🌱" }
];

function Rewards({ completedChallenges = [], greenPoints = 120 }) {
  const earned = challengeList.filter(item =>
    completedChallenges.includes(item.id)
  );

  return (
    <div className="activity">
      <h1>🎖️ My Green Rewards</h1>
      <h2>🌟 Your Green Points: {greenPoints}</h2>

      <p>Keep making sustainable choices to earn rewards!</p>

      <h2>Completed Challenges</h2>

      {earned.length === 0 ? (
        <p>No rewards earned yet. Complete a challenge to get started!</p>
      ) : (
        <div className="cards">
          {earned.map(item => (
            <div className="card" key={item.id}>
              <h1>{item.icon}</h1>
              <h2>{item.title}</h2>
              <p>✓ Challenge completed</p>
              <h3>🏆 +{item.points} Green Points</h3>
            </div>
          ))}
        </div>
      )}

      <h2>Available Rewards</h2>

      <div className="cards">
        <div className="card">
          <h2>🌿 Eco Beginner</h2>
          <p>Earn 100 Green Points</p>
          {greenPoints >= 100 ? "✓ Unlocked" : "🔒 Locked"}
        </div>

        <div className="card">
          <h2>🌳 Green Champion</h2>
          <p>Earn 300 Green Points</p>
          {greenPoints >= 300 ? "✓ Unlocked" : "🔒 Locked"}
        </div>

        <div className="card">
          <h2>🌍 Planet Protector</h2>
          <p>Earn 500 Green Points</p>
          {greenPoints >= 500 ? "✓ Unlocked" : "🔒 Locked"}
        </div>
      </div>
    </div>
  );
}

export default Rewards;