
function Footprint({ activities = [] }) {
  const categories = ["transport", "electricity", "food", "waste"];

  const total = activities.reduce(
    (sum, item) => sum + Number(item.emissions || 0),
    0
  );

  const categoryData = categories.map(category => {
    const amount = activities
      .filter(item => item.category?.toLowerCase() === category)
      .reduce(
        (sum, item) => sum + Number(item.emissions || 0),
        0
      );

    return {
      name: category,
      amount,
      percentage: total > 0 ? (amount / total) * 100 : 0
    };
  });

  return (
    <div className="activity">
      <h1>My Carbon Footprint 📊</h1>
      <p>Understand your environmental impact.</p>

      <div className="cards">
        <div className="card">
          <h3>Total Carbon Footprint</h3>
          <h2>{total.toFixed(2)} kg CO₂e</h2>
        </div>

        <div className="card">
          <h3>Activities Recorded</h3>
          <h2>{activities.length}</h2>
        </div>
      </div>

      <section className="activity">
        <h2>Category-wise Emissions</h2>

        {categoryData.map(item => (
          <div key={item.name} className="card">
            <div style={{
              display: "flex",
              justifyContent: "space-between"
            }}>
              <strong>{item.name.toUpperCase()}</strong>
              <strong>{item.amount.toFixed(2)} kg CO₂e</strong>
            </div>

            <div style={{
              background: "#e5e7eb",
              height: "14px",
              borderRadius: "20px",
              marginTop: "12px",
              overflow: "hidden"
            }}>
              <div style={{
                width: `${item.percentage}%`,
                background: "#16834b",
                height: "100%",
                borderRadius: "20px"
              }} />
            </div>

            <p>{item.percentage.toFixed(1)}% of total emissions</p>
          </div>
        ))}
      </section>
    </div>
  );
}

export default Footprint;
