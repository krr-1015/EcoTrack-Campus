import { useMemo, useState } from "react";

const factors = {
  transport: {
    Walking: [0, "km"],
    Bicycle: [0, "km"],
    Bus: [0.089, "km"],
    "Public transport": [0.089, "km"],
    "Car (petrol)": [0.192, "km"],
    "Carpool (per person)": [0.096, "km"],
    "Electric scooter": [0.035, "km"],
  },
  electricity: {
    "Electricity used": [0.42, "kWh"],
    "Lights switched off": [-0.12, "action"],
    "Device unplugged": [-0.04, "action"],
  },
  food: {
    "Plant-based meal": [0.5, "meal"],
    "Vegetarian meal": [1.1, "meal"],
    "Chicken meal": [2.5, "meal"],
    "Beef meal": [6.5, "meal"],
    "Local seasonal meal": [0.8, "meal"],
  },
  waste: {
    "Plastic avoided": [-0.18, "kg"],
    "Recycling sorted": [-0.12, "kg"],
    "Food waste reduced": [-0.35, "kg"],
    "General waste": [0.45, "kg"],
  },
};

const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

function AddActivity({ onAdd = () => {} }) {
  const [category, setCategory] = useState("transport");
  const [type, setType] = useState("Walking");
  const [quantity, setQuantity] = useState("");
  const [date, setDate] = useState(today());
  const [description, setDescription] = useState("");
  const [saved, setSaved] = useState(false);

  const options = Object.keys(factors[category]);
  const [factor, unit] = factors[category][type];
  const emissions = useMemo(
    () => Number(quantity || 0) * factor,
    [quantity, factor],
  );

  function changeCategory(event) {
    const nextCategory = event.target.value;
    setCategory(nextCategory);
    setType(Object.keys(factors[nextCategory])[0]);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const amount = Number(quantity);
    if (!Number.isFinite(amount) || amount <= 0) return;

    onAdd({
      category,
      type,
      quantity: amount,
      unit,
      date,
      description: description.trim(),
      factor,
      emissions: Number((amount * factor).toFixed(3)),
    });
    setQuantity("");
    setDescription("");
    setSaved(true);
  }

  return (
    <section className="activity">
      <h1>Log an activity</h1>
      <p>Record an everyday choice to estimate its environmental impact.</p>

      <form onSubmit={handleSubmit}>
        <label htmlFor="activity-category">Activity category</label>
        <select id="activity-category" value={category} onChange={changeCategory}>
          <option value="transport">Transportation</option>
          <option value="electricity">Energy</option>
          <option value="food">Food</option>
          <option value="waste">Waste</option>
        </select>

        <label htmlFor="activity-type">Activity type</label>
        <select id="activity-type" value={type} onChange={event => setType(event.target.value)}>
          {options.map(option => <option key={option} value={option}>{option}</option>)}
        </select>

        <label htmlFor="activity-quantity">Amount ({unit})</label>
        <input
          id="activity-quantity"
          type="number"
          min="0.01"
          step="any"
          value={quantity}
          onChange={event => setQuantity(event.target.value)}
          placeholder={`Enter an amount in ${unit}`}
          required
        />

        <label htmlFor="activity-date">Date</label>
        <input id="activity-date" type="date" max={today()} value={date} onChange={event => setDate(event.target.value)} required />

        <label htmlFor="activity-description">Note (optional)</label>
        <textarea id="activity-description" rows="3" maxLength="160" value={description} onChange={event => setDescription(event.target.value)} />

        <p>Estimated footprint: {(Number.isFinite(emissions) ? emissions : 0).toFixed(2)} kg CO2e</p>
        <button type="submit">Save activity</button>
        {saved && <p role="status">Activity saved. Your totals have been updated.</p>}
      </form>

      <p>Emission factors are illustrative estimates for this prototype.</p>
    </section>
  );
}

export default AddActivity;
