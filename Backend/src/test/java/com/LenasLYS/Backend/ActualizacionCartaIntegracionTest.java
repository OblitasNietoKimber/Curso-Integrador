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
}
