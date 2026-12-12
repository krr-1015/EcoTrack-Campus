function Leaderboard({ students = [], currentUserEmail }) {
  const sortedStudents = [...students].sort(
    (first, second) => second.points - first.points || first.name.localeCompare(second.name)
  );

  return (
    <section className="activity">
      <h1>Campus leaderboard</h1>
      <p>See how the campus community is building greener habits.</p>

      {sortedStudents.length === 0 ? (
        <div className="card">
          <h2>No rankings yet</h2>
          <p>Student rankings will appear here once accounts have earned green points.</p>
        </div>
      ) : (
        <div className="cards">
          {sortedStudents.map((student, index) => (
            <article className="card" key={student.email || student.id}>
              <p className="stat-label">Rank {index + 1}</p>
              <h2>{student.name}</h2>
              <p>{student.department || "Campus community"}</p>
              <strong>{Number(student.points || 0).toLocaleString()} green points</strong>
              {student.email === currentUserEmail && <p>Your current ranking</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default Leaderboard;
