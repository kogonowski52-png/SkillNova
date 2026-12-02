export default function CatalogLoading() {
  return (
    <div
      className="section container"
      role="status"
      aria-label="Ładowanie kursów"
    >
      <div className="skeleton skeleton-title" />
      <div className="course-grid">
        {[1, 2, 3, 4].map((item) => (
          <div className="skeleton skeleton-card" key={item} />
        ))}
      </div>
    </div>
  );
}
