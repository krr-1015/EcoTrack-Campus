function Dashboard({ activities = [], greenPoints = 120 }) {
  const total = activities.reduce(
    (sum, item) => sum + Number(item.emissions || 0),
    0
  );

  return (
    <div>
      <h1>Welcome to EcoTrack Campus 🌿</h1>
      <p>Track today. Reduce tomorrow.</p>

      <div className="cards">
        <div className="card">
          <h3>Total Carbon Footprint</h3>
          <h2>{total.toFixed(2)} kg CO₂e</h2>
        </div>

        <div className="card">
          <h3>Green Points 🏆</h3>
          <h2>{greenPoints}</h2>
          <p>Keep earning rewards!</p>
        </div>

        <div className="card">
          <h3>Activities Recorded</h3>
          <h2>{activities.length}</h2>
        </div>
      </div>

      <section className="activity">
        <h2>Recent Activities</h2>

        {activities.length === 0 ? (
          <p>No activities recorded yet.</p>
        ) : (
          activities.slice(-5).reverse().map((item, index) => (
            <p key={index}>
              {item.category} – {item.type}:
              {" "}{Number(item.emissions).toFixed(2)} kg CO₂e
            </p>
          ))
        )}
      </section>
    </div>
  );
}

export default Dashboard;