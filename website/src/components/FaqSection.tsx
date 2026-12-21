import { FAQ_ITEMS } from "@/lib/faqData";

export function FaqSection() {
  return (
    <section className="faq-section" id="faq" aria-labelledby="faq-heading">
      <div className="wrap">
        <div className="section-heading">
          <span className="section-pill">Common questions</span>
          <h2 id="faq-heading">
            Everything to know about PaperPuff.
          </h2>
          <p>
            Straight answers on our free desktop resume builder, CV maker,
            honest job tailoring, ATS-friendly PDF exports, and local-first
            privacy.
          </p>
        </div>

        <div className="faq-grid">
          {FAQ_ITEMS.map((item, idx) => (
            <details
              key={item.id}
              className="faq-item"
              open={idx < 2}
            >
              <summary className="faq-question">
                <span>{item.question}</span>
                <span className="faq-chevron" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="faq-answer">{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
