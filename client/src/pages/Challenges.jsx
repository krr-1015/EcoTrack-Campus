import { useEffect, useState } from "react";

const challenges = [
  {
    id: 1,
    title: "Plastic-Free Week",
    description: "Avoid single-use plastic for 7 days.",
    target: "7 days",
    points: 100,
    icon: "♻️"
  },
  {
    id: 2,
    title: "Green Commuter",
    description: "Use public transport, cycling or walking.",
    target: "5 trips",
    points: 75,
    icon: "🚲"
  },
  {
    id: 3,
    title: "Save Electricity",
    description: "Complete 5 electricity-saving actions.",
    target: "5 actions",
    points: 75,
    icon: "💡"
  },
  {
    id: 4,
    title: "Waste Warrior",
    description: "Complete 5 waste-reduction actions.",
    target: "5 actions",
    points: 100,
    icon: "🌱"
  }
];

function Challenges({ completedChallenges = [], setCompletedChallenges }) {
  const [joined, setJoined] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("ecotrack-joined-challenges") || "[]"
      );
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(
      "ecotrack-joined-challenges",
      JSON.stringify(joined)
    );
  }, [joined]);

  function joinChallenge(id) {
    setJoined(old => [...old, id]);
  }

  function completeChallenge(id) {
    if (!completedChallenges.includes(id)) {
      setCompletedChallenges(old => [...old, id]);
    }
  }

  return (
    <div>
      <h1>🌱 Green Challenges</h1>
      <p>Make your campus greener, one action at a time!</p>

      <div className="cards">
        {challenges.map(challenge => {
          const joinedChallenge = joined.includes(challenge.id);
          const completed = completedChallenges.includes(challenge.id);

          return (
            <div className="card" key={challenge.id}>
              <h1>{challenge.icon}</h1>
              <h2>{challenge.title}</h2>
              <p>{challenge.description}</p>
              <p>Target: {challenge.target}</p>
              <h3>🏆 {challenge.points} Green Points</h3>

              {completed ? (
                <button disabled>✓ Completed</button>
              ) : joinedChallenge ? (
                <button onClick={() => completeChallenge(challenge.id)}>
                  Mark Completed
                </button>
              ) : (
                <button onClick={() => joinChallenge(challenge.id)}>
                  Join Challenge
                </button>
              )}
            </div>
          );
        })}
      </div>

      <p>Note: Challenge completion is self-reported in this prototype.</p>
    </div>
  );
}

export default Challenges;