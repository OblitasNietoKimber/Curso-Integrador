import { useEffect, useState } from 'react';
import { ServicioProductos } from '../../services/ServicioProductos';
import type { Producto } from '../../tipos';
import { Icon } from '../Icon';
import { usarCarrito } from '../../hooks/usarCarrito';

const specialties = [
  { key: 'pollo', title: 'Pollo a la brasa', description: 'El clásico que nos identifica', categoryId: 'pollo' },
  { key: 'combos', title: 'Combos', description: 'La mejor combinación de sabor', categoryId: 'combos' },
  { key: 'parrillas', title: 'Parrillas', description: 'Carnes con el auténtico sabor a la leña', categoryId: 'parrillas' },
  { key: 'bebidas', title: 'Bebidas y acompañamientos', description: 'El complemento perfecto', categoryId: 'bebidas' },
];

const promocionesDestacadas = [
  {
    id: 'combos-02',
    variante: 'familiar',
    imagen: 'familiar',
    etiqueta: 'Promo familiar',
    titulo: 'Pollo a la brasa',
    incluye: ['papas grandes', 'ensalada familiar', 'Inca Kola 1.5 L'],
  },
  {
    id: 'parrillas-11',
    variante: 'parrillera',
    imagen: 'parrillera-chicha',
    etiqueta: 'Promo parrillera',
    titulo: 'Parrilla familiar',
    incluye: ['papas + ensalada', 'jarra de chicha morada'],
  },
  {
    id: 'combos-super-oferton',
    variante: 'oferton',
    imagen: 'super-oferton',
    etiqueta: 'Súper Ofertón',
    titulo: '1 pollo entero + ½ pollo',
    incluye: ['papas fritas', 'ensalada', 'Coca-Cola 1.5 L'],
  },
];

type PromocionDeInicio = (typeof promocionesDestacadas)[number] & { producto: Producto };

function FoodImage({ name, alt }: { name: string; alt: string }) {
  return (
    <img
      src={`/images/home/${name}-1080.webp`}
      srcSet={`/images/home/${name}-640.webp 640w, /images/home/${name}-1080.webp 1080w`}
      sizes="(max-width: 650px) 94vw, (max-width: 1100px) 46vw, 31vw"
      alt={alt}
      width="1080"
      height="432"
      loading="lazy"
      decoding="async"
    />
  );
}

export function CatalogoInicio({ alNavegar }: { alNavegar: (ruta: string) => void }) {
  const { agregar } = usarCarrito();
  const [promociones, setPromociones] = useState<PromocionDeInicio[]>([]);

  useEffect(() => {
    let activo = true;
    ServicioProductos.obtenerTodos({ categoria: 'combos' }).then(productos => {
      if (activo) {
        setPromociones(promocionesDestacadas.flatMap(promocion => {
          const producto = productos.find(item => item.id === promocion.id);
          return producto ? [{ ...promocion, producto }] : [];
        }));
      }
    }).catch(() => {});
    return () => { activo = false; };
  }, []);

  return (
    <>
      <section id="especialidades" className="home-specialties home-section">
        <div className="home-container">
          <div className="home-section-heading">
            <div>
              <p className="home-eyebrow">Lo mejor de nuestra cocina</p>
              <h2>Nuestras especialidades</h2>
            </div>
            <button className="home-more" type="button" onClick={() => alNavegar('/carta')}>
              Ver toda la carta
              <Icon name="arrow" />
            </button>
          </div>
          <div className="specialty-grid">
            {specialties.map(item => (
              <button
                key={item.key}
                type="button"
                className="specialty-card"
                onClick={() => alNavegar(`/carta?categoria=${item.categoryId}`)}
              >
                <FoodImage name={item.key} alt="" />
                <div className="specialty-copy">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  <span className="round-arrow">
                    <Icon name="arrow" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section id="promociones" className="home-promotions home-section">
        <div className="home-container">
          <div className="home-section-heading">
            <h2>
              Promociones que <span className="home-script">encienden el antojo</span>
            </h2>
            <button className="home-more" type="button" onClick={() => alNavegar('/carta?categoria=combos')}>
              Ver todos los combos
              <Icon name="arrow" />
            </button>
          </div>
          {promociones.length > 0 && (
            <div className="promotion-grid">
              {promociones.map(({ producto, variante, imagen, etiqueta, titulo, incluye }) => {
                const [entero, centimos] = producto.precio.toFixed(2).split('.');
                return (
                  <article className={`promotion-card promotion-${variante}`} key={producto.id}>
                    <FoodImage name={imagen} alt="" />
                    <div className="promotion-copy">
                      <span className="promotion-label">{etiqueta}</span>
                      <h3>{titulo}</h3>
                      <p>{incluye.map(linea => <span key={linea}>+ {linea}</span>)}</p>
                      <strong className="promotion-price"><span>S/</span> {entero}<sup>.{centimos}</sup></strong>
                    </div>
                    <button
                      type="button"
                      className="promotion-add-button"
                      onClick={() => agregar(producto.id, 1)}
                      aria-label={`Añadir ${producto.nombre} al carrito`}
                    >
                      <Icon name="cart" />
                      <span>Añadir<span className="promotion-add-extra"> al carrito</span></span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
