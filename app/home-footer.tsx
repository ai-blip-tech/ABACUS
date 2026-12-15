import Link from "next/link";
import "./home-footer.css";

const socialMarks = [
  { name: "Telegram", icon: "M20.8 4.5 3.3 11.3c-1.2.5-1.2 1.2-.2 1.5l4.5 1.4 10.5-6.6c.5-.3.9-.1.6.2l-8.5 7.7-.3 4.5c.5 0 .7-.2 1-.5l2.2-2.1 4.6 3.4c.9.5 1.5.3 1.7-.8l3-14.1c.3-1.3-.5-1.9-1.6-1.4Z" },
  { name: "ВКонтакте", icon: "M12.9 18c-6.5 0-10.2-4.5-10.4-12h3.3c.1 5.5 2.5 7.9 4.4 8.4V6h3.1v4.8c1.9-.2 3.9-2.4 4.5-4.8h3.1c-.5 3-2.7 5.2-4.3 6.1 1.6.8 4.1 2.7 5 5.9h-3.4c-.7-2.3-2.6-4.1-4.9-4.3V18Z" },
  { name: "Pinterest", icon: "M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 .1-2.9l1.3-5.6s-.3-.7-.3-1.6c0-1.5.8-2.6 1.9-2.6.9 0 1.4.7 1.4 1.5 0 .9-.6 2.2-.9 3.5-.3 1 .5 1.8 1.5 1.8 1.8 0 3-2.3 3-4.9 0-2-1.3-3.4-3.7-3.4-2.7 0-4.3 2-4.3 4.2 0 .8.2 1.3.5 1.7.2.2.2.3.1.6l-.2.6c-.1.3-.3.3-.5.2-1.2-.4-1.8-1.7-1.8-3.1 0-2.3 2-5.1 6-5.1 3.2 0 5.3 2.3 5.3 4.8 0 3.3-1.9 5.8-4.6 5.8-1 0-1.9-.5-2.2-1.1l-.6 2.7c-.3.9-.7 1.8-1 2.5A10 10 0 1 0 12 2Z" },
];

export default function HomeFooter() {
  return (
    <footer className="home-footer" id="для-дизайнеров">
      <div className="home-footer-main">
        <div className="home-footer-brand">
          <Link className="home-footer-wordmark" href="/" aria-label="Room Design — на главную">ROOM DESIGN</Link>
          <p>Пространство для лучшей жизни</p>
        </div>
        <div className="home-footer-contact">
          <button className="home-footer-button" type="button" aria-haspopup="dialog" data-contact-open>Связаться с нами</button>
          <ul className="home-footer-socials" aria-label="Социальные сети">
            {socialMarks.map(({ name, icon }) => (
              <li key={name}>
                <svg role="img" aria-label={name} viewBox="0 0 24 24">
                  <path fill="currentColor" d={icon} />
                </svg>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="home-footer-bottom">
        <small>© 2026 Room Design. All rights reserved.</small>
        <nav aria-label="Документы Room Design">
          <Link href="/pricing?document=privacy#rd-privacy-title">Политика конфиденциальности</Link>
          <Link href="/pricing?document=offer#rd-offer-title">Публичная оферта</Link>
        </nav>
      </div>
      <dialog className="home-contact-dialog" aria-labelledby="home-contact-title" data-contact-dialog>
        <div className="home-contact-heading">
          <h2 id="home-contact-title">Связаться с нами</h2>
          <button className="home-contact-close" type="button" aria-label="Закрыть" data-contact-close>×</button>
        </div>
        <form action="/api/contact" method="post" data-contact-form>
          <label>Имя<input name="name" autoComplete="name" required maxLength={120} /></label>
          <label>Номер телефона<input name="phone" type="tel" autoComplete="tel" required maxLength={40} /></label>
          <label>Сообщение<textarea name="message" rows={5} required maxLength={4000} /></label>
          <button className="home-footer-button" type="submit">Отправить</button>
        </form>
        <p className="home-contact-error" role="alert" data-contact-error hidden />
        <p className="home-contact-success" role="status" data-contact-success tabIndex={-1} hidden>Спасибо! Сообщение отправлено.</p>
      </dialog>
      <script type="module" async src="/contact-form.js" />
    </footer>
  );
}
