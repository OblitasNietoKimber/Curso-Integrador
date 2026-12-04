import { Icon } from './Icon';
import { SocialIcon, type SocialNetwork } from './SocialIcon';

interface PropiedadesPiePagina {
  alNavegar: (ruta: string) => void;
}

const socialNetworks: SocialNetwork[] = ['Facebook', 'Instagram', 'TikTok', 'YouTube'];

const ANIO_ACTUAL = new Date().getFullYear();

export function PiePagina({ alNavegar }: PropiedadesPiePagina) {
  return (
    <footer className="home-footer" id="contacto">
      <div className="home-container">

        <div className="footer-main">
          <a
            className="footer-logo"
            href="/"
            aria-label="Loko Brasa, inicio"
            onClick={e => {
              e.preventDefault();
              alNavegar('/');
            }}
          >
            <img
              src="/images/logo.webp"
              alt="Loko Brasa"
              width="255"
              height="322"
              loading="lazy"
            />
          </a>

          <nav aria-label="Enlaces rápidos">
            <h3>Enlaces rápidos</h3>
            <div>
              {['Inicio', 'Carta', 'Promociones', 'Carrito'].map(section => (
                <button
                  type="button"
                  key={section}
                  onClick={() =>
                    alNavegar(
                      section === 'Inicio'
                        ? '/'
                        : section === 'Carta'
                        ? '/carta'
                        : section === 'Promociones'
                        ? '/promociones'
                        : '/carrito'
                    )
                  }
                >
                  {section}
                </button>
              ))}
            </div>
          </nav>

          <div className="footer-contact">
            <h3>Contáctanos</h3>
            <button type="button" onClick={() => alNavegar('/carta')}>
              <Icon name="phone" />(01) 700-0000
            </button>
            <button type="button" onClick={() => alNavegar('/carta')}>
              <Icon name="pin" />Lima, Perú
            </button>
          </div>

          <div className="footer-social">
            <h3>Síguenos</h3>
            <div>
              {socialNetworks.map(name => (
                <button
                  type="button"
                  key={name}
                  aria-label={name}
                  onClick={() => {}}
                >
                  <SocialIcon name={name} />
                </button>
              ))}
            </div>
          </div>

          <p className="footer-phrase home-script">
            Más que una comida,<br />una tradición peruana
          </p>
        </div>

        <div className="footer-bottom">
          <span>
            © {ANIO_ACTUAL} Loko Brasa · Leñas y Sabores. Pollería en Carabayllo, Lima.
          </span>
          <span>
            Sabor peruano, en cada brasa.{' '}
            <span className="peru-flag" aria-label="Perú" role="img" />
          </span>
        </div>
      </div>
    </footer>
  );
}
