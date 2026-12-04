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
        cargarPromocionesNavidenas();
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

    private void cargarPromocionesNavidenas() throws Exception {
        if (actualizacionAplicada(3)) {
            return;
        }

        List<String> promocionesAnteriores = List.of(
                "promo-terror-familiar", "promo-parrilla-embrujada", "promo-terror-duo",
                "promo-combos-08", "promo-combos-12", "promo-combos-04", "promo-pollo-02",
                "promo-bebidas-02", "promo-acompanamientos-11");
        promocionRepositorio.findAllById(promocionesAnteriores)
                .forEach(promocion -> promocion.setActiva(false));

        Map<String, BigDecimal> preciosCarta = new HashMap<>();
        ClassPathResource recurso = new ClassPathResource("datos/catalog.json");
        try (InputStream is = recurso.getInputStream()) {
            objectMapper.readTree(is).required("products").forEach(producto -> preciosCarta.put(
                    producto.required("id").asText(), producto.required("price").decimalValue()));
        }

        List<Promocion> promociones = List.of(
                promocionNavidena(preciosCarta, "mostro", "Mostro Navideño",
                        "Mostro de pollo a la brasa con chaufa, papas fritas, ensalada y Coca-Cola personal.",
                        21, "individual", 6, "pollo-mostro", "bebidas-03"),
                promocionNavidena(preciosCarta, "nochebuena", "Combo Nochebuena",
                        "Oferta de pollo entero con papas fritas, ensalada, gaseosa de 1.5 L y trío de cremas.",
                        64, "familiar", 5, "combos-02", "salsas-11"),
                promocionNavidena(preciosCarta, "parrilla", "Parrilla en Familia",
                        "Parrilla familiar con jarra de chicha morada y una porción extra de papas fritas.",
                        95, "familiar", 4, "parrillas-11", "acompanamientos-03"),
                promocionNavidena(preciosCarta, "broaster", "Broaster para Compartir",
                        "Combo Broaster #2 con dos piezas, papas fritas, ensalada, gaseosa personal y papas extra.",
                        27, "familiar", 3, "broaster-combo-2", "acompanamientos-03"),
                promocionNavidena(preciosCarta, "chijaukay", "Chijaukay Festivo",
                        "Chijaukay de pollo con arroz salteado al wok y chicha morada personal.",
                        21, "individual", 2, "chaufas-chijaukay", "bebidas-05"),
                promocionNavidena(preciosCarta, "salchipapa", "Salchipapa de Navidad",
                        "Salchipapa especial con huevo frito, ensalada e Inca Kola personal.",
                        13, "individual", 1, "broaster-salchipapa-especial", "bebidas-01")
        );

        promocionRepositorio.saveAll(promociones);
        registrarActualizacion(3);
        log.info("Se cargaron {} promociones navideñas.", promociones.size());
    }

    private Promocion promocionNavidena(Map<String, BigDecimal> preciosCarta,
            String clave, String nombre, String descripcion, int precio, String tamano,
            int popularidad, String plato, String adicional) {
        BigDecimal precioOriginal = preciosCarta.get(plato).add(preciosCarta.get(adicional));
        String categoria = "familiar".equals(tamano) ? "familiares" : "individuales";
        return Promocion.builder()
                .id("promo-navidad-" + clave)
                .nombre(nombre)
                .descripcion(descripcion)
                .precio(BigDecimal.valueOf(precio))
                .precioOriginal(precioOriginal)
                .insignia("EDICIÓN NAVIDEÑA")
                .iconoInsignia("snowflake")
                .tonoInsignia("winter")
                .tamano(tamano)
                .filtros("combos," + categoria)
                .imagen("/images/promotions/navidad-" + clave + ".webp")
                .popularidad(popularidad)
                .activa(true)
                .build();
    }
}
