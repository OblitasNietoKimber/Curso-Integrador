import ExcelJS from "exceljs";

export type ExportCell = string | number | boolean | Date;
const red = "FFCF001B";
const ink = "FF19202B";
const gray = "FFF2F4F7";
const headerRow = 8;
const firstDataRow = headerRow + 1;
const currency = '"S/" #,##0.00;[Red]("S/" #,##0.00)';
const titles: Record<string, string> = {
  productos: "Inventario de productos",
  promociones: "Promociones",
  clientes: "Clientes",
  usuarios: "Usuarios",
  pedidos: "Pedidos",
  reporte: "Reporte de ventas",
  inventario: "Inventario de insumos",
  proveedores: "Proveedores",
  pagos: "Historial de pagos",
  comprobantes: "Comprobantes",
  "historial-cocina": "Historial de cocina",
  "resumen-caja": "Resumen de caja",
};
const moneyColumn = (header: string) =>
  /precio|costo|monto|importe|ingreso|gasto|^total$|valor stock|vuelto/i.test(
    header,
  );
const excelDate = (date: Date) =>
  new Date(
    Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds(),
    ),
  );

function typed(value: ExportCell, header: string): ExportCell {
  if (value instanceof Date) return excelDate(value);
  if (typeof value !== "string") return value;
  if (
    /fecha|actualizado|recibido|^listo$/i.test(header) &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    Number.isFinite(Date.parse(value))
  )
    return excelDate(new Date(value));
  if (moneyColumn(header) && /^S\/\s*-?\d+(\.\d+)?$/.test(value))
    return Number(value.replace(/^S\/\s*/, ""));
  if (/^fecha$|^actualizado$/i.test(header)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const date = new Date(`${value}T00:00:00Z`);
      if (Number.isFinite(date.getTime())) return date;
    }
    const match = value.match(
      /^(\d{1,2})\/(\d{1,2})\/(\d{2,4}),?\s*(?:(\d{1,2}):(\d{2})\s*([ap])\.?.*m\.?)?$/i,
    );
    if (match) {
      let hour = Number(match[4] || 0);
      if (match[6])
        hour = (hour % 12) + (match[6].toLowerCase() === "p" ? 12 : 0);
      return new Date(
        Date.UTC(
          Number(match[3]) < 100 ? 2000 + Number(match[3]) : Number(match[3]),
          Number(match[2]) - 1,
          Number(match[1]),
          hour,
          Number(match[5] || 0),
        ),
      );
    }
  }
  return value;
}

async function logoData() {
  const image = new Image();
  image.src = "/images/logo.webp";
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  canvas.getContext("2d")!.drawImage(image, 0, 0);
  return canvas.toDataURL("image/png");
}

function decorate(
  sheet: ExcelJS.Worksheet,
  title: string,
  columns: number,
  imageId: number,
) {
  sheet.views = [
    {
      state: "frozen",
      xSplit: columns >= 8 ? 1 : 0,
      ySplit: headerRow,
      topLeftCell: columns >= 8 ? "B9" : "A9",
      showGridLines: false,
    },
  ];
  sheet.properties.defaultRowHeight = 24;
  sheet.properties.tabColor = { argb: red };
  sheet.pageSetup = {
    orientation: "landscape",
    paperSize: 9,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    printTitlesRow: "1:8",
    margins: {
      left: 0.25,
      right: 0.25,
      top: 0.4,
      bottom: 0.4,
      header: 0.15,
      footer: 0.15,
    },
  };
  sheet.headerFooter.oddFooter = "&LLoko Brasa&RPágina &P de &N";
  const emuPerPixel = 9525;
  sheet.addImage(imageId, {
    tl: { nativeCol: 0, nativeColOff: 4 * emuPerPixel, nativeRow: 1, nativeRowOff: 3 * emuPerPixel },
    br: { nativeCol: 0, nativeColOff: 49 * emuPerPixel, nativeRow: 2, nativeRowOff: 22 * emuPerPixel },
    editAs: "oneCell",
  } as ExcelJS.ImageRange & { editAs: string });
  sheet.mergeCells(2, 3, 3, columns);
  sheet.getCell(2, 3).value = title.toUpperCase();
  sheet.getCell(2, 3).font = {
    name: "Aptos Display",
    size: 22,
    bold: true,
    color: { argb: ink },
  };
  sheet.getCell(2, 3).alignment = {
    vertical: "middle",
    horizontal: "left",
    wrapText: true,
  };
  sheet.getRow(2).height = 28;
  sheet.getRow(3).height = 23;
  sheet.mergeCells(4, 1, 4, columns);
  const band = sheet.getCell(4, 1);
  band.value = `  LOKO BRASA   ·   Exportado el ${new Date().toLocaleDateString("es-PE")}`;
  band.fill = { type: "pattern", pattern: "solid", fgColor: { argb: red } };
  band.font = {
    name: "Aptos",
    size: 10,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  band.alignment = { vertical: "middle" };
  sheet.getRow(4).height = 25;
}

async function reportWorkbook() {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Loko Brasa";
  workbook.created = new Date();
  workbook.calcProperties.fullCalcOnLoad = true;
  const imageId = workbook.addImage({ base64: await logoData(), extension: "png" });
  return { workbook, imageId };
}

function addReportSheet(
  workbook: ExcelJS.Workbook,
  imageId: number,
  name: string,
  headers: string[],
  source: ExportCell[][],
  totalsEnabled = name !== "resumen-caja",
) {
  const title = titles[name.toLowerCase()] || name;
  const priceIndex = headers.indexOf("Precio");
  const stockIndex = headers.indexOf("Stock");
  const categoryIndex = headers.findIndex((header) => /^categoría$/i.test(header));
  const product = name.toLowerCase() === "productos" && priceIndex >= 0 && stockIndex >= 0 && categoryIndex >= 0;
  const columns = ["N.º", ...headers, ...(product ? ["Valor stock (S/)"] : [])];
  const width = Math.max(product ? 8 : 4, columns.length);
  const sheet = workbook.addWorksheet((product ? "Productos" : title).slice(0, 31));
  const columnLetter = (index: number) => sheet.getColumn(index + 2).letter;
  const numericValue = (value: ExportCell, header: string) => {
    const result = typed(value ?? "", header);
    return typeof result === "number" ? result : 0;
  };
  const stockValue = (row: ExportCell[]) =>
    numericValue(row[priceIndex], headers[priceIndex]) * numericValue(row[stockIndex], headers[stockIndex]);
  const rows = source.map((row, i) => {
    const values: ExcelJS.CellValue[] = [
      i + 1,
      ...row.map((value, c) => typed(value, headers[c])),
    ];
    if (product) {
      values.push({
        formula: `${columnLetter(priceIndex)}${i + firstDataRow}*${columnLetter(stockIndex)}${i + firstDataRow}`,
        result: stockValue(row),
      });
    }
    return values;
  });
  const numeric = columns.map(
    (header, c) =>
      c > 0 &&
      (rows.some((row) => typeof row[c] === "number") ||
        (product && c === columns.length - 1)) &&
      !/tel[eé]fono|documento|ruc|sku|^pedido$|^id$|^c[oó]digo$/i.test(header),
  );
  sheet.addTable({
    name: `DatosExportados${sheet.id}`,
    ref: `A${headerRow}`,
    headerRow: true,
    totalsRow: totalsEnabled && rows.length > 0,
    style: { theme: "TableStyleMedium2", showRowStripes: false },
    columns: columns.map((header, c) => ({
      name: header,
      filterButton: true,
      ...(c === 1
        ? { totalsRowLabel: "Totales visibles" }
        : numeric[c]
          ? /^precio/i.test(header)
            ? {
                totalsRowFunction: "custom" as const,
                totalsRowFormula: `IF(SUBTOTAL(102,${sheet.getColumn(c + 1).letter}9:${sheet.getColumn(c + 1).letter}${8 + Math.max(1, rows.length)})=0,0,SUBTOTAL(101,${sheet.getColumn(c + 1).letter}9:${sheet.getColumn(c + 1).letter}${8 + Math.max(1, rows.length)}))`,
              }
            : { totalsRowFunction: "sum" as const }
          : {}),
    })),
    rows: rows.length ? rows : [columns.map(() => null)],
  });
  for (let c = 1; c <= width; c++) {
    const header = columns[c - 1] || "";
    sheet.getColumn(c).width =
      c === 1
        ? 7
        : Math.min(
            60,
            Math.max(
              18,
              header.length + 4,
              ...source
                .slice(0, 150)
                .map((row) => String(row[c - 2] ?? "").length + 2),
            ),
          );
    if (/producto|promoción|insumo|nombre|cliente|concepto|descripci[oó]n/i.test(header))
      sheet.getColumn(c).width = Math.max(32, sheet.getColumn(c).width ?? 0);
    if (/sku/i.test(header)) sheet.getColumn(c).width = 20;
  }
  const lastData = 8 + Math.max(1, rows.length);
  sheet.eachRow((row) =>
    row.eachCell((cell) => {
      if (row.number < 8) return;
      const c = Number(cell.col);
      const header = columns[c - 1] || "";
      cell.font = {
        name: /sku/i.test(header) ? "Consolas" : "Aptos",
        size: 10.5,
        bold: c === 2,
        color: { argb: "FF17212F" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal:
          typeof cell.value === "number" ||
          cell.type === ExcelJS.ValueType.Formula
            ? "right"
            : cell.value instanceof Date || c === 1
              ? "center"
              : "left",
        indent: c === 1 || cell.value instanceof Date ? 0 : 1,
        wrapText: true,
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: {
          argb:
            row.number > 8 && row.number % 2 === 0 ? "FFF8F9FB" : "FFFFFFFF",
        },
      };
      cell.border = { bottom: { style: "hair", color: { argb: "FFE5E9EF" } } };
      if (moneyColumn(header)) cell.numFmt = currency;
      else if (cell.value instanceof Date) cell.numFmt = typeof source[row.number - firstDataRow]?.[c - 2] === "string"
        && /^\d{4}-\d{2}-\d{2}$/.test(String(source[row.number - firstDataRow]?.[c - 2]))
        ? "dd/mm/yyyy"
        : "dd/mm/yyyy hh:mm";
      else if (numeric[c - 1]) cell.numFmt = "#,##0.##;[Red](#,##0.##)";
    }),
  );
  sheet.getRow(8).eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: red } };
    cell.font = {
      name: "Aptos Display",
      size: 10,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "left",
      indent: 1,
      wrapText: true,
    };
  });
  sheet.getRow(headerRow).height = 34;
  for (let r = firstDataRow; r <= lastData; r++) {
    const lines = (source[r - firstDataRow] ?? []).map((value, c) =>
      typeof value === "string"
        ? value.split(/\r?\n/).reduce((sum, line) =>
            sum + Math.max(1, Math.ceil(line.length / ((sheet.getColumn(c + 2).width ?? 18) - 5))), 0)
        : 1,
    );
    sheet.getRow(r).height = Math.min(390, Math.max(28, Math.max(1, ...lines) * 16 + 12));
  }
  if (totalsEnabled && rows.length) {
    const totals = sheet.getRow(lastData + 1);
    totals.height = 32;
    totals.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ink } };
      cell.font = { name: "Aptos", size: 10, bold: true, color: { argb: "FFFFFFFF" } };
    });
  }
  const metrics: {
    label: string;
    formula?: string;
    value: number;
    format?: string;
  }[] = [
    {
      label: "REGISTROS VISIBLES",
      formula: `SUBTOTAL(102,A${firstDataRow}:A${lastData})`,
      value: rows.length,
    },
  ];
  if (product) {
    metrics.push({
      label: "UNIDADES VISIBLES",
      formula: `SUBTOTAL(109,${columnLetter(stockIndex)}9:${columnLetter(stockIndex)}${lastData})`,
      value: source.reduce((sum, row) => sum + numericValue(row[stockIndex], headers[stockIndex]), 0),
    });
    metrics.push({
      label: "VALOR DEL STOCK",
      formula: `SUBTOTAL(109,${sheet.getColumn(columns.length).letter}9:${sheet.getColumn(columns.length).letter}${lastData})`,
      value: source.reduce((sum, row) => sum + stockValue(row), 0),
      format: currency,
    });
    metrics.push({
      label: "CATEGORÍAS EXPORTADAS",
      value: new Set(source.map((row) => row[categoryIndex])).size,
    });
  } else if (totalsEnabled) {
    columns.forEach((header, c) => {
      if (numeric[c] && metrics.length < Math.floor(width / 2) && metrics.length < 4)
        metrics.push({
          label: `${/^precio/i.test(header) ? "PROMEDIO" : "TOTAL"} ${header.toUpperCase()}`,
          formula: `SUBTOTAL(${/^precio/i.test(header) ? 101 : 109},${sheet.getColumn(c + 1).letter}9:${sheet.getColumn(c + 1).letter}${lastData})`,
          value:
            source.reduce(
              (sum, row) => sum + numericValue(row[c - 1], header),
              0,
            ) / (/^precio/i.test(header) ? source.length || 1 : 1),
          format: moneyColumn(header) ? currency : undefined,
        });
    });
  }
  metrics.forEach((metric, i) => {
    const col = i * 2 + 1;
    sheet.mergeCells(6, col, 6, col + 1);
    sheet.mergeCells(7, col, 7, col + 1);
    const label = sheet.getCell(6, col);
    label.value = metric.label;
    const cell = sheet.getCell(7, col);
    cell.value = metric.formula
      ? { formula: metric.formula, result: metric.value }
      : metric.value;
    cell.numFmt = metric.format ?? "#,##0.##";
    for (const target of [label, cell]) {
      target.fill = { type: "pattern", pattern: "solid", fgColor: { argb: gray } };
      target.font = { name: "Aptos", size: target === label ? 10 : 15, bold: true, color: { argb: ink } };
      target.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    }
  });
  sheet.getRow(6).height = 27;
  sheet.getRow(7).height = 26;
  sheet.mergeCells(lastData + 3, 1, lastData + 3, width);
  const hint = sheet.getCell(lastData + 3, 1);
  hint.value = rows.length
    ? "Usa las flechas del encabezado para filtrar y ordenar. Los indicadores y totales se actualizan con las filas visibles."
    : "No hay registros que coincidan con los filtros de la aplicación.";
  hint.font = {
    name: "Aptos",
    size: 10,
    italic: true,
    color: { argb: "FF637084" },
  };
  hint.alignment = { wrapText: true };
  sheet.getRow(lastData + 3).height = 30;
  decorate(sheet, title, width, imageId);
  const stateColumn =
    columns.findIndex((header) => /^estado$/i.test(header)) + 1;
  if (stateColumn && rows.length) {
    const letter = sheet.getColumn(stateColumn).letter;
    for (const [status, foreground, background] of [
      ["Activo", "FF007B45", "FFE2F5E9"],
      ["Activa", "FF007B45", "FFE2F5E9"],
      ["Pagado", "FF007B45", "FFE2F5E9"],
      ["Emitido", "FF007B45", "FFE2F5E9"],
      ["Entregado", "FF007B45", "FFE2F5E9"],
      ["Cancelado", "FFCF001B", "FFFFE8EC"],
      ["Stock bajo", "FFCF001B", "FFFFE8EC"],
      ["Inactivo", "FF637084", "FFF2F4F7"],
      ["Inactiva", "FF637084", "FFF2F4F7"],
    ]) {
      sheet.addConditionalFormatting({
        ref: `${letter}9:${letter}${lastData}`,
        rules: [
          {
            type: "cellIs",
            operator: "equal",
            formulae: [`"${status}"`],
            priority: 1,
            style: {
              font: { bold: true, color: { argb: foreground } },
              fill: {
                type: "pattern",
                pattern: "solid",
                fgColor: { argb: background },
              },
            },
          },
        ],
      });
    }
  }
  if (product) {
    const summary = workbook.addWorksheet("Resumen");
    for (let c = 1; c <= 4; c++) summary.getColumn(c).width = c === 1 ? 32 : 22;
    decorate(summary, "Resumen del catálogo", 4, imageId);
    summary.views = [{ showGridLines: false }];
    const categories = [...new Set(source.map((row) => String(row[categoryIndex])))];
    const catCol = columnLetter(categoryIndex);
    const stockCol = columnLetter(stockIndex);
    const valueCol = sheet.getColumn(columns.length).letter;
    summary.addTable({
      name: "ResumenCategorias",
      ref: "A8",
      headerRow: true,
      totalsRow: true,
      style: { theme: "TableStyleMedium2", showRowStripes: true },
      columns: [
        { name: "Categoría", totalsRowLabel: "Total exportado" },
        { name: "Productos", totalsRowFunction: "sum" },
        { name: "Unidades", totalsRowFunction: "sum" },
        { name: "Valor stock (S/)", totalsRowFunction: "sum" },
      ],
      rows: categories.length
        ? categories.map((category, i) => {
            const matches = source.filter((row) => String(row[categoryIndex]) === category);
            return [
              category,
              {
                formula: `COUNTIF(Productos!${catCol}9:${catCol}${lastData},A${i + 9})`,
                result: matches.length,
              },
              {
                formula: `SUMIF(Productos!${catCol}9:${catCol}${lastData},A${i + 9},Productos!${stockCol}9:${stockCol}${lastData})`,
                result: matches.reduce((sum, row) => sum + numericValue(row[stockIndex], headers[stockIndex]), 0),
              },
              {
                formula: `SUMIF(Productos!${catCol}9:${catCol}${lastData},A${i + 9},Productos!${valueCol}9:${valueCol}${lastData})`,
                result: matches.reduce((sum, row) => sum + stockValue(row), 0),
              },
            ];
          })
        : [[null, null, null, null]],
    });
    summary.getColumn(4).numFmt = currency;
    summary.eachRow((row) =>
      row.eachCell((cell) => {
        if (row.number >= 8) {
          cell.font = { name: "Aptos", size: 11, bold: row.number === 8 };
          cell.alignment = { vertical: "middle", wrapText: true };
          row.height = 28;
        }
      }),
    );
    summary.getRow(8).eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: red } };
      cell.font = {
        name: "Aptos",
        size: 10,
        bold: true,
        color: { argb: "FFFFFFFF" },
      };
    });
    summary.getCell("A6").value =
      "Resumen de los registros exportados. Los filtros de Productos no cambian este resumen por categoría.";
    summary.mergeCells("A6:D6");
    summary.getCell("A6").alignment = { wrapText: true };
    summary.getRow(6).height = 32;
  }
  return sheet;
}

export async function createOperationsWorkbook(name: string, headers: string[], source: ExportCell[][]) {
  const { workbook, imageId } = await reportWorkbook();
  if (name === "Reporte de ventas" || name === "reporte") {
    const period = source.find(([section]) => section === "Periodo");
    const summary = source.filter(([section]) => section === "Resumen").map((row) => row.slice(1));
    const overview = addReportSheet(workbook, imageId, "Resumen", ["Indicador", "Valor"], [
      ...(period ? [["Desde", period[1]], ["Hasta", period[2]]] : []),
      ...summary,
    ], false);
    if (period) {
      [period[1], period[2]].forEach((value, i) => {
        const date = typed(value, "Fecha");
        if (date instanceof Date) {
          const cell = overview.getCell(firstDataRow + i, 3);
          cell.value = date;
          cell.numFmt = "dd/mm/yyyy";
        }
      });
    }
    summary.forEach(([label], i) => {
      if (typeof label === "string" && label.includes("(S/)")) {
        overview.getCell(firstDataRow + (period ? 2 : 0) + i, 3).numFmt = currency;
      }
    });
    const groups = [
      { group: "Ventas diarias", name: "Ventas diarias", headers: ["Fecha", "Importe (S/)"] },
      { group: "Canales (pedidos)", name: "Canales", headers: ["Canal", "Pedidos"] },
      { group: "Métodos de pago (S/)", name: "Métodos de pago", headers: ["Método", "Importe (S/)"] },
      { group: "Productos (unidades)", name: "Productos más vendidos", headers: ["Producto", "Unidades"] },
    ];
    for (const group of groups) {
      addReportSheet(workbook, imageId, group.name, group.headers,
        source.filter(([section]) => section === group.group).map((row) => row.slice(1)));
    }
  } else {
    addReportSheet(workbook, imageId, name, headers, source);
  }
  return workbook;
}

export async function saveOperationsExcel(
  name: string,
  headers: string[],
  rows: ExportCell[][],
) {
  const workbook = await createOperationsWorkbook(name, headers, rows);
  const buffer = await workbook.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name}.xlsx`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
