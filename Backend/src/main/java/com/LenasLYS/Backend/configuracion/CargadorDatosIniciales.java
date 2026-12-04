package com.LenasLYS.Backend.configuracion;

import com.LenasLYS.Backend.modelo.Categoria;
import com.LenasLYS.Backend.modelo.Producto;
import com.LenasLYS.Backend.modelo.Promocion;
import com.LenasLYS.Backend.repositorio.CategoriaRepositorio;
import com.LenasLYS.Backend.repositorio.ProductoRepositorio;
import com.LenasLYS.Backend.repositorio.PromocionRepositorio;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.InputStream;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class CargadorDatosIniciales implements CommandLineRunner {

    private final CategoriaRepositorio categoriaRepositorio;
    private final ProductoRepositorio productoRepositorio;
    private final PromocionRepositorio promocionRepositorio;
    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbcTemplate;

    @Override
    @Transactional(rollbackFor = Exception.class)
    public void run(String... args) throws Exception {
        actualizarCatalogo();
        ajustarPlatosDeLaCarta();
        cargarPromociones();
    }

    private void actualizarCatalogo() throws Exception {
        if (actualizacionAplicada(1)) {
            return;
        }

        ClassPathResource recurso = new ClassPathResource("datos/catalog.json");
        try (InputStream is = recurso.getInputStream()) {
            JsonNode catalogo = objectMapper.readTree(is);
            Map<String, Categoria> categorias = cargarCategorias(catalogo.required("categories"));
            cargarProductos(catalogo.required("products"), categorias);

            List<String> retirados = new ArrayList<>();
            catalogo.required("retiredProductIds").forEach(nodo -> retirados.add(nodo.asText()));
            productoRepositorio.findAllById(retirados).forEach(producto -> producto.setActivo(false));

            registrarActualizacion(1);
            log.info("Catálogo actualizado con {} productos.", catalogo.required("products").size());
        }
    }

    private void ajustarPlatosDeLaCarta() throws Exception {
        if (actualizacionAplicada(2)) {
            return;
        }

        List<String> porciones = List.of("pollo-02", "pollo-05");
        List<String> platos = List.of(
                "pollo-loko", "pollo-combo-extremo", "chaufas-tipakay", "chaufas-chijaukay", "criollo-bistec");
        List<String> ids = new ArrayList<>(porciones);
        ids.addAll(platos);
        Map<String, Producto> existentes = new HashMap<>();
        productoRepositorio.findAllById(ids).forEach(producto -> existentes.put(producto.getId(), producto));
        ClassPathResource recurso = new ClassPathResource("datos/catalog.json");
        try (InputStream is = recurso.getInputStream()) {
            for (JsonNode nodo : objectMapper.readTree(is).required("products")) {
                String id = nodo.required("id").asText();
                Producto producto = existentes.get(id);
                if (producto == null) {
                    continue;
                }
                producto.setImagen(nodo.required("image").asText());
                if (platos.contains(id)) {
                    producto.setDescripcion(nodo.required("description").asText());
                }
            }
        }

        productoRepositorio.findById("parrillas-milanesa").ifPresent(producto -> producto.setActivo(false));
        registrarActualizacion(2);
    }

    private boolean actualizacionAplicada(int version) {
        return Boolean.TRUE.equals(jdbcTemplate.queryForObject(
                "SELECT aplicado FROM actualizaciones_catalogo WHERE version = ? FOR UPDATE",
                Boolean.class, version));
    }

    private void registrarActualizacion(int version) {
        jdbcTemplate.update("UPDATE actualizaciones_catalogo SET aplicado = TRUE WHERE version = ?", version);
    }

    private Map<String, Categoria> cargarCategorias(JsonNode datos) {
        Map<String, Categoria> categorias = new HashMap<>();
        int orden = 1;
        for (JsonNode nodo : datos) {
            String id = nodo.required("id").asText();
            Categoria categoria = categoriaRepositorio.findById(id)
                    .orElseGet(() -> Categoria.builder().id(id).build());
            categoria.setNombre(nodo.required("name").asText());
            categoria.setIcono(nodo.required("icon").asText());
            categoria.setOrden(orden++);
            categoria.setActiva(true);
            categorias.put(id, categoriaRepositorio.save(categoria));
        }
        return categorias;
    }

    private void cargarProductos(JsonNode datos, Map<String, Categoria> categorias) {
        List<String> ids = new ArrayList<>();
        datos.forEach(nodo -> ids.add(nodo.required("id").asText()));
        Map<String, Producto> existentes = new HashMap<>();
        productoRepositorio.findAllById(ids).forEach(producto -> existentes.put(producto.getId(), producto));

        List<Producto> productos = new ArrayList<>();
        for (JsonNode nodo : datos) {
            String id = nodo.required("id").asText();
            String categoriaId = nodo.required("category").asText();
            Categoria categoria = categorias.get(categoriaId);
            if (categoria == null) {
                throw new IllegalStateException("Categoría desconocida para el producto " + id + ": " + categoriaId);
            }

            Producto producto = existentes.get(id);
            if (producto == null) {
                producto = Producto.builder()
                        .id(id)
                        .esNuevo(nodo.path("isNew").asBoolean())
                        .esPromocion(nodo.path("promo").asBoolean())
                        .build();
            }
            producto.setCategoria(categoria);
            producto.setNombre(nodo.required("name").asText());
            producto.setDescripcion(nodo.required("description").asText());
            producto.setPrecio(nodo.required("price").decimalValue());
            producto.setTamano(nodo.required("size").asText());
            producto.setPopularidad(nodo.required("popular").asInt());
            producto.setImagen(nodo.required("image").asText());
            producto.setActivo(true);
            productos.add(producto);
        }
        productoRepositorio.saveAll(productos);
    }

    private void cargarPromociones() {
        if (promocionRepositorio.count() > 0) {
            log.info("Las promociones ya se encuentran cargadas en la base de datos.");
            return;
        }

        List<Promocion> promociones = List.of(
            Promocion.builder()
                .id("promo-terror-familiar")
                .nombre("Combo Familiar del Terror")
                .descripcion("1 pollo a la brasa + papas grandes + ensalada familiar + 1 Coca-Cola de 1.5 L + salsas de la casa")
                .precio(new BigDecimal("64.90"))
                .precioOriginal(new BigDecimal("89.90"))
                .insignia("EDICIÓN HALLOWEEN")
                .iconoInsignia("pumpkin")
                .tonoInsignia("orange")
                .tamano("familiar")
                .filtros("combos,familiares")
                .imagen("/images/promotions/familiar.webp")
                .popularidad(3)
                .activa(true)
                .build(),
            Promocion.builder()
                .id("promo-parrilla-embrujada")
                .nombre("Combo Parrilla Embrujada")
                .descripcion("1/2 pollo a la brasa + anticuchos + chorizo + papas grandes + ensalada + salsas de la casa")
                .precio(new BigDecimal("49.90"))
                .precioOriginal(new BigDecimal("69.90"))
                .insignia("LA MÁS PEDIDA")
                .iconoInsignia("flame")
                .tonoInsignia("red")
                .tamano("compartir")
                .filtros("combos,familiares")
                .imagen("/images/promotions/parrilla.webp")
                .popularidad(2)
                .activa(true)
                .build(),
            Promocion.builder()
                .id("promo-terror-duo")
                .nombre("Terror Dúo")
                .descripcion("2 cuartos de pollo a la brasa + papas medianas + ensalada + 2 Coca-Cola personales + salsas de la casa")
                .precio(new BigDecimal("34.90"))
                .precioOriginal(new BigDecimal("52.90"))
                .insignia("SOLO POR TEMPORADA")
                .iconoInsignia("clock")
                .tonoInsignia("orange")
                .tamano("compartir")
                .filtros("combos")
                .imagen("/images/promotions/duo.webp")
                .popularidad(1)
                .activa(true)
                .build(),
            Promocion.builder()
                .id("promo-combos-08")
                .nombre("Doble Brasa de Medianoche")
                .descripcion("2 pollos a la brasa + 2 porciones de papas familiares + 2 ensaladas familiares + 2 gaseosas de 1.5 L")
                .precio(new BigDecimal("99.90"))
                .precioOriginal(new BigDecimal("129.90"))
                .insignia("SOLO POR TEMPORADA")
                .iconoInsignia("clock")
                .tonoInsignia("orange")
                .tamano("familiar")
                .filtros("combos,familiares")
                .imagen("/images/carta/products/combos-08.webp")
                .popularidad(8)
                .activa(true)
                .build(),
            Promocion.builder()
                .id("promo-combos-12")
                .nombre("Banquete de la Noche")
                .descripcion("1 pollo entero + 1 porción de anticuchos + 1 chorizo parrillero + papas grandes + ensalada")
                .precio(new BigDecimal("74.90"))
                .precioOriginal(new BigDecimal("94.90"))
                .insignia("LA MÁS PEDIDA")
                .iconoInsignia("flame")
                .tonoInsignia("red")
                .tamano("familiar")
                .filtros("combos,familiares")
                .imagen("/images/carta/products/combos-12.webp")
                .popularidad(7)
                .activa(true)
                .build(),
            Promocion.builder()
                .id("promo-combos-04")
                .nombre("Combo Brasa y Chaufa Encantado")
                .descripcion("1/4 de pollo a la brasa + porción generosa de arroz chaufa + papas fritas y cremas")
                .precio(new BigDecimal("22.90"))
                .precioOriginal(new BigDecimal("29.90"))
                .insignia("EDICIÓN HALLOWEEN")
                .iconoInsignia("pumpkin")
                .tonoInsignia("orange")
                .tamano("individual")
                .filtros("combos,individuales")
                .imagen("/images/carta/products/combos-04.webp")
                .popularidad(6)
                .activa(true)
                .build(),
            Promocion.builder()
                .id("promo-pollo-02")
                .nombre("Cuarto de Brasa del Terror")
                .descripcion("1/4 de pollo a la brasa con papas fritas, ensalada clásica y salsas peruanas")
                .precio(new BigDecimal("14.90"))
                .precioOriginal(new BigDecimal("18.90"))
                .insignia("SOLO POR TEMPORADA")
                .iconoInsignia("clock")
                .tonoInsignia("orange")
                .tamano("individual")
                .filtros("individuales")
                .imagen("/images/carta/products/pollo-02.webp")
                .popularidad(5)
                .activa(true)
                .build(),
            Promocion.builder()
                .id("promo-bebidas-02")
                .nombre("Inca Kola para Compartir 1.5 L")
                .descripcion("Gaseosa Inca Kola 1.5 L helada, el sabor de la peruanidad")
                .precio(new BigDecimal("8.90"))
                .precioOriginal(new BigDecimal("12.90"))
                .insignia("LA MÁS PEDIDA")
                .iconoInsignia("flame")
                .tonoInsignia("red")
                .tamano("compartir")
                .filtros("bebidas")
                .imagen("/images/carta/products/bebidas-02.webp")
                .popularidad(4)
                .activa(true)
                .build(),
            Promocion.builder()
                .id("promo-acompanamientos-11")
                .nombre("Salchipapas del Terror")
                .descripcion("Papas fritas crujientes con salchicha Frankfurt premium y variedad de cremas")
                .precio(new BigDecimal("21.90"))
                .precioOriginal(new BigDecimal("29.90"))
                .insignia("EDICIÓN HALLOWEEN")
                .iconoInsignia("pumpkin")
                .tonoInsignia("orange")
                .tamano("compartir")
                .filtros("acompanamientos")
                .imagen("/images/carta/products/acompanamientos-11.webp")
                .popularidad(3)
                .activa(true)
                .build()
        );

        promocionRepositorio.saveAll(promociones);
        log.info("Se cargaron {} promociones iniciales.", promociones.size());
    }
}
