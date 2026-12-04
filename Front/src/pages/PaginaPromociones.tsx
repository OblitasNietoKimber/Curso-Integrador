import { useState, useEffect } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { SnowTrail } from '../components/SnowTrail';
import { TarjetaPromocion } from '../components/promociones/TarjetaPromocion';
import { CategoriasCarta } from '../components/catalogo/CategoriasCarta';
import { ServicioPromociones } from '../services/ServicioPromociones';
import { usarCarrito } from '../hooks/usarCarrito';
import type { Promocion } from '../tipos';

const promotionCategories: { id: string; label: string; icon: IconName }[] = [
  { id: 'todas', label: 'Todas', icon: 'grid' },
  { id: 'individuales', label: 'Individuales', icon: 'user' },
  { id: 'familiares', label: 'Familiares', icon: 'users' },
];

export function PaginaPromociones() {
  const [promociones, setPromociones] = useState<Promocion[]>([]);
  const [categoria, setCategoria] = useState('todas');
  const [busqueda, setBusqueda] = useState('');
  const [limit, setLimit] = useState(6);
  const [cargando, setCargando] = useState(true);

  const { agregar } = usarCarrito();

  useEffect(() => {
    let activo = true;

    const espera = window.setTimeout(() => {
      ServicioPromociones.obtenerTodas({ categoria, buscar: busqueda })
        .then(datos => {
          if (activo) setPromociones(datos);
        })
        .catch(() => {
          if (activo) setPromociones([]);
        })
        .finally(() => {
          if (activo) setCargando(false);
        });
    }, busqueda.trim() ? 250 : 0);

    return () => {
      activo = false;
      window.clearTimeout(espera);
    };
  }, [categoria, busqueda]);

  return (
    <main className="promotions-page" id="contenido">
      <SnowTrail />
      <section className="promotions-hero" aria-labelledby="promotions-title">
        <div className="promotions-hero-background">
          <img
            src="/images/promotions/navidad-hero.webp"
            alt=""
            width="923"
            height="299"
            fetchPriority="high"
          />
        </div>
        <div className="promotions-hero-copy">
          <span className="promotions-hero-ornament" aria-hidden="true">✦</span>
          <h1 id="promotions-title">Promociones <span>navideñas</span></h1>
          <p>Combos para celebrar en familia</p>
        </div>
      </section>

      <div className="promotions-container">
        <label className="carta-inline-search" id="carta-search">
          <Icon name="search" />
          <input
            type="search"
            aria-label="Buscar promociones"
            placeholder="Buscar promociones…"
            value={busqueda}
            onChange={event => {
              setCargando(true);
              setBusqueda(event.target.value);
              setLimit(6);
            }}
          />
        </label>

        <div className="carta-toolbar">
          <CategoriasCarta
            categoriaSeleccionada={categoria}
            alSeleccionar={val => {
              if (val !== categoria) setCargando(true);
              setCategoria(val);
              setLimit(6);
            }}
            categorias={[]}
            label="Categorías de promociones"
            tabs={promotionCategories.map(item => ({
              id: item.id,
              name: item.label,
              icon: item.icon,
              image: `/images/carta/categories/${item.id === 'familiares' ? 'combos' : 'pollo'}.webp`,
            }))}
          />
        </div>

        <section aria-label="Ofertas de temporada">
          <p className="sr-only" role="status">
            {cargando ? 'Cargando promociones…' : `${promociones.length} promociones disponibles`}
          </p>

          {!cargando && promociones.length > 0 ? (
            <>
              <div className="promo-offer-grid">
                {promociones.slice(0, limit).map(promotion => (
                  <TarjetaPromocion
                    key={promotion.id}
                    promocion={promotion}
                    alAgregar={(id, count) => agregar(id, count)}
                  />
                ))}
              </div>
              {limit < promociones.length && (
                <button
                  type="button"
                  className="carta-load-more"
                  onClick={() => setLimit(prev => prev + 6)}
                >
                  Ver más productos <Icon name="arrow" />
                </button>
              )}
            </>
          ) : !cargando ? (
            <div className="carta-no-results">
              <Icon name="search" />
              <h2>No encontramos esa promoción</h2>
              <p>Prueba otro nombre o cambia la categoría.</p>
              <button
                type="button"
                onClick={() => {
                  setBusqueda('');
                  setCategoria('todas');
                  setLimit(6);
                }}
              >
                Ver todas las promociones
              </button>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
