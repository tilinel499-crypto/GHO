package mx.gho.trazabilidad.controller;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellType;
import org.apache.poi.ss.usermodel.DataFormatter;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.usermodel.WorkbookFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

@RestController
@RequestMapping("/api/discos/importar/xlsx")
public class ImportacionDiscoController {
	private static final long MAX_FILE_SIZE = 5 * 1024 * 1024;
	private static final int MAX_ROWS = 251;
	private static final int MAX_COLUMNS = 40;

	@PostMapping(value = "/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	public List<List<String>> preview(@RequestPart("file") MultipartFile file) {
		if (file.isEmpty() || file.getSize() > MAX_FILE_SIZE) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El archivo Excel debe pesar entre 1 byte y 5 MB");
		}
		if (file.getOriginalFilename() == null || !file.getOriginalFilename().toLowerCase(java.util.Locale.ROOT).endsWith(".xlsx")) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona un libro Excel .xlsx");
		}

		try (Workbook workbook = WorkbookFactory.create(file.getInputStream())) {
			if (workbook.getNumberOfSheets() == 0) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El libro no contiene hojas");
			}
			Sheet sheet = workbook.getSheetAt(0);
			if (sheet.getPhysicalNumberOfRows() == 0 || sheet.getLastRowNum() + 1 > MAX_ROWS) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La primera hoja debe contener encabezados y hasta 250 filas");
			}
			DataFormatter formatter = new DataFormatter(java.util.Locale.ROOT);
			List<List<String>> rows = new ArrayList<>();
			int lastColumn = 0;
			for (Row row : sheet) lastColumn = Math.max(lastColumn, row.getLastCellNum());
			if (lastColumn <= 0 || lastColumn > MAX_COLUMNS) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La hoja debe contener entre 1 y 40 columnas");
			}

			for (Row row : sheet) {
				List<String> values = new ArrayList<>(lastColumn);
				boolean nonEmpty = false;
				for (int index = 0; index < lastColumn; index++) {
					Cell cell = row.getCell(index, Row.MissingCellPolicy.RETURN_BLANK_AS_NULL);
					if (cell != null && cell.getCellType() == CellType.FORMULA) {
						throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El libro contiene fórmulas; reemplázalas por valores antes de importar");
					}
					String value = cell == null ? "" : cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)
							? cell.getLocalDateTimeCellValue().toLocalDate().toString()
							: formatter.formatCellValue(cell).trim();
					nonEmpty |= !value.isEmpty();
					values.add(value);
				}
				if (nonEmpty) rows.add(values);
			}
			if (rows.size() < 2) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La primera hoja debe incluir encabezados y al menos un registro");
			}
			if (rows.size() > MAX_ROWS) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El límite es de 250 registros por archivo");
			}
			return rows;
		} catch (ResponseStatusException exception) {
			throw exception;
		} catch (IOException exception) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "No se pudo leer el libro Excel .xlsx", exception);
		}
	}
}
