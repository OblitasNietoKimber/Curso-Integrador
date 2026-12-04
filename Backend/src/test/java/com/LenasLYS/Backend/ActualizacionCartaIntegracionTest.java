package com.LenasLYS.Backend;

import com.LenasLYS.Backend.configuracion.CargadorDatosIniciales;
import com.LenasLYS.Backend.modelo.Producto;
import com.LenasLYS.Backend.repositorio.CategoriaRepositorio;
import com.LenasLYS.Backend.repositorio.ProductoRepositorio;
import com.LenasLYS.Backend.servicio.ProductoServicio;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ActualizacionCartaIntegracionTest {

    @Autowired private CargadorDatosIniciales cargador;
    @Autowired private CategoriaRepositorio categorias;
    @Autowired private ProductoRepositorio productos;
    @Autowired private ProductoServicio servicio;
    @Autowired private EntityManager entityManager;
    @Autowired private JdbcTemplate jdbcTemplate;

    @Test
    void actualizaLaCartaExistenteSinBorrarProductosNiRepetirLaCarga() throws Exception {
        var categoria = categorias.findById("salsas").orElseThrow();
        productos.save(Producto.builder().id("salsas-09").categoria(categoria)
                .nombre("Crema de rocoto").precio(new BigDecimal("3.90")).build());
        productos.save(Producto.builder().id("salsa-personalizada").categoria(categoria)
                .nombre("Salsa del local").precio(new BigDecimal("4.00")).build());
        var bebida = productos.findById("bebidas-01").orElseThrow();
        bebida.setPrecio(new BigDecimal("5.90"));
        bebida.setStock(7);
        entityManager.flush();
        jdbcTemplate.update("UPDATE actualizaciones_catalogo SET aplicado = FALSE WHERE version = 1");

        cargador.run();
        entityManager.flush();
        entityManager.clear();

        assertThat(productos.findById("salsas-09").orElseThrow().getActivo()).isFalse();
        assertThat(productos.findById("salsa-personalizada").orElseThrow().getActivo()).isTrue();
        assertThat(categorias.findById("saltados").orElseThrow().getNombre()).isEqualTo("Criollo");
        assertThat(servicio.filtrar("combos", null, null, "popular"))
                .extracting(com.LenasLYS.Backend.dto.ProductoDTO::getNombre)
                .startsWith("Oferta", "Ofertón", "Súper Ofertón");
        var actualizada = productos.findById("bebidas-01").orElseThrow();
        assertThat(actualizada.getPrecio()).isEqualByComparingTo("5.00");
        assertThat(actualizada.getStock()).isEqualTo(7);

        actualizada.setPrecio(new BigDecimal("6.00"));
        cargador.run();
        entityManager.flush();
        entityManager.clear();
        assertThat(productos.findById("bebidas-01").orElseThrow().getPrecio()).isEqualByComparingTo("6.00");
    }

    @Test
    void corrigeLosPlatosEnUnaBaseConLaCartaYaCargada() throws Exception {
        var cuarto = productos.findById("pollo-02").orElseThrow();
        cuarto.setImagen("/images/carta/products/pollo-02.webp");
        cuarto.setDescripcion("Descripción personalizada");
        var polloLoko = productos.findById("pollo-loko").orElseThrow();
        polloLoko.setDescripcion("Descripción anterior");
        polloLoko.setPrecio(new BigDecimal("21.00"));
        polloLoko.setStock(7);
        var parrillas = categorias.findById("parrillas").orElseThrow();
        productos.save(Producto.builder().id("parrillas-milanesa").categoria(parrillas)
                .nombre("Milanesa").precio(new BigDecimal("20.00")).build());
        entityManager.flush();
        jdbcTemplate.update("UPDATE actualizaciones_catalogo SET aplicado = FALSE WHERE version = 2");

        cargador.run();
        entityManager.flush();
        entityManager.clear();

        var cuartoActualizado = productos.findById("pollo-02").orElseThrow();
        assertThat(cuartoActualizado.getImagen()).endsWith("/pollo-05.webp");
        assertThat(cuartoActualizado.getDescripcion()).isEqualTo("Descripción personalizada");
        assertThat(productos.findById("pollo-05").orElseThrow().getImagen()).endsWith("/pollo-02.webp");
        var lokoActualizado = productos.findById("pollo-loko").orElseThrow();
        assertThat(lokoActualizado.getDescripcion()).contains("papas fritas y ensalada");
        assertThat(lokoActualizado.getImagen()).endsWith("/pollo-loko-v2.webp");
        assertThat(lokoActualizado.getPrecio()).isEqualByComparingTo("21.00");
        assertThat(lokoActualizado.getStock()).isEqualTo(7);
        assertThat(productos.findById("parrillas-milanesa").orElseThrow().getActivo()).isFalse();
        assertThat(servicio.filtrar(null, null, "POLLO", "popular"))
                .extracting(com.LenasLYS.Backend.dto.ProductoDTO::getId)
                .contains("pollo-02", "pollo-loko", "chaufas-tipakay", "combos-02");

        lokoActualizado.setDescripcion("Ajuste posterior");
        cargador.run();
        assertThat(productos.findById("pollo-loko").orElseThrow().getDescripcion()).isEqualTo("Ajuste posterior");
    }
}
