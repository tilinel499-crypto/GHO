package com.gho.trazabilidad;

import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.io.ByteArrayOutputStream;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ImportacionDiscoExcelApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void previewsXlsxRowsWithoutImportingThem() throws Exception {
		byte[] workbook = createWorkbook(false);
		MockMultipartFile file = new MockMultipartFile("file", "inventario.xlsx",
				"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", workbook);

		mockMvc.perform(multipart("/api/discos/importar/xlsx/preview").file(file)
						.header("X-Test-Role", "Supervisor"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0][0]").value("clave"))
				.andExpect(jsonPath("$[1][0]").value("XLSX-DISK-01"))
				.andExpect(jsonPath("$[1][1]").value("Operativo"));
	}

	@Test
	void rejectsFormulasAndNonXlsxFiles() throws Exception {
		MockMultipartFile formulaFile = new MockMultipartFile("file", "inventario.xlsx",
				"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", createWorkbook(true));
		mockMvc.perform(multipart("/api/discos/importar/xlsx/preview").file(formulaFile)
						.header("X-Test-Role", "Supervisor"))
				.andExpect(status().isBadRequest());

		MockMultipartFile csvFile = new MockMultipartFile("file", "inventario.csv", "text/csv", "clave,estado".getBytes());
		mockMvc.perform(multipart("/api/discos/importar/xlsx/preview").file(csvFile)
						.header("X-Test-Role", "Supervisor"))
				.andExpect(status().isBadRequest());
	}

	private byte[] createWorkbook(boolean formula) throws Exception {
		try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
			var sheet = workbook.createSheet("Inventario");
			var header = sheet.createRow(0);
			header.createCell(0).setCellValue("clave");
			header.createCell(1).setCellValue("estado");
			var disk = sheet.createRow(1);
			disk.createCell(0).setCellValue("XLSX-DISK-01");
			if (formula) disk.createCell(1).setCellFormula("\"Operativo\"");
			else disk.createCell(1).setCellValue("Operativo");
			workbook.write(output);
			return output.toByteArray();
		}
	}
}
