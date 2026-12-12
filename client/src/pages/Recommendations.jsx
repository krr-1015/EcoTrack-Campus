function Recommendations({ activities }) {
  const totals = {
    transport: 0,
    electricity: 0,
    food: 0,
    waste: 0
  };

  activities.forEach(item => {
    totals[item.category] =
      (totals[item.category] || 0) + item.emissions;
  });

  const suggestions = [
    {
      category: "transport",
      title: "Choose greener transportation",
      description: "Try cycling, walking, public transport or carpooling."
    },
    {
      category: "electricity",
      title: "Save electricity",
      description: "Switch off lights and unused electronic equipment."
    },
    {
      category: "food",
      title: "Make sustainable food choices",
      description: "Reduce food waste and explore lower-impact meals."
    },
    {
      category: "waste",
      title: "Reduce waste",
      description: "Separate recyclable waste and avoid single-use plastics."
    }
  ];

  const highest = Object.entries(totals)
    .sort((a, b) => b[1] - a[1])[0];

  return (
    <div>
      <h1>🌱 Your Eco Recommendations</h1>
      <p>Suggestions based on your recorded activities.</p>

      {activities.length > 0 && (
        <div className="card">
          <h3>Your largest recorded emission category</h3>
          <h2>{highest[0]}</h2>
          <p>
            Recorded emissions: {highest[1].toFixed(2)} kg CO₂e
          </p>
        </div>
      )}

      <div className="cards">
        {suggestions.map(item => (
          <div className="card" key={item.category}>
            <h3>{item.title}</h3>
            <p>{item.description}</p>

            {totals[item.category] > 0 && (
              <p>
                Your recorded emissions:{" "}
                {totals[item.category].toFixed(2)} kg CO₂e
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export default Recommendations;