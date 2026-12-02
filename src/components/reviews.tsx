export type VerifiedReview = {
  orderId: string;
  displayName: string;
  quote: string;
};

export function Reviews({ reviews }: { reviews: VerifiedReview[] }) {
  if (!reviews.length) return null;
  return (
    <section className="section container" aria-labelledby="opinie">
      <h2 id="opinie">Opinie kursantów</h2>
      <div className="three-grid">
        {reviews.map(({ orderId, displayName, quote }) => (
          <figure className="notice" key={orderId}>
            <blockquote>{quote}</blockquote>
            <figcaption>{displayName}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
