package mx.gho.trazabilidad.serviceImpl;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Iterator;
import java.util.Locale;
import java.util.UUID;

@Service
public class TerminalLogoStorageService {
    private static final long MAX_SIZE = 2 * 1024 * 1024;
    private final Path directory;

    public TerminalLogoStorageService(
            @Value("${gho.terminal.logo.directory:${user.home}/gho-terminal-logos}") String directory) {
        this.directory = Path.of(directory).toAbsolutePath().normalize();
    }

    public String store(MultipartFile image) {
        if (image == null || image.isEmpty()) return null;
        if (image.getSize() > MAX_SIZE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La imagen debe pesar 2 MB o menos.");
        }

        String contentType = image.getContentType() == null ? "" : image.getContentType().toLowerCase(Locale.ROOT);
        String extension = switch (contentType) {
            case "image/png" -> ".png";
            case "image/jpeg" -> ".jpg";
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La imagen debe ser PNG o JPG.");
        };
        validateImage(image, contentType);

        String fileName = UUID.randomUUID() + extension;
        Path target = directory.resolve(fileName).normalize();
        if (!target.startsWith(directory)) {
            throw new IllegalStateException("La ruta de la imagen de terminal no es válida.");
        }
        try {
            Files.createDirectories(directory);
            Files.copy(image.getInputStream(), target);
        } catch (IOException exception) {
            throw new IllegalStateException("No se pudo guardar la imagen de la terminal.", exception);
        }
        return fileName;
    }

    public Resource load(String fileName) {
        Path file = resolve(fileName);
        if (!Files.isRegularFile(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "La imagen de la terminal no existe.");
        }
        return new FileSystemResource(file);
    }

    public String contentType(String fileName) {
        return fileName.toLowerCase(Locale.ROOT).endsWith(".png") ? "image/png" : "image/jpeg";
    }

    private void validateImage(MultipartFile image, String expectedType) {
        try (ImageInputStream input = ImageIO.createImageInputStream(image.getInputStream())) {
            if (input == null) throw invalidImage();
            Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw invalidImage();
            ImageReader reader = readers.next();
            try {
                reader.setInput(input, true, true);
                int width = reader.getWidth(0);
                int height = reader.getHeight(0);
                String actualFormat = reader.getFormatName().toLowerCase(Locale.ROOT);
                boolean validFormat = expectedType.equals("image/png")
                        ? actualFormat.equals("png")
                        : actualFormat.equals("jpeg") || actualFormat.equals("jpg");
                if (!validFormat || width < 1 || height < 1 || width > 2048 || height > 2048) {
                    throw invalidImage();
                }
            } finally {
                reader.dispose();
            }
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El archivo no es una imagen PNG o JPG válida.", exception);
        }
    }

    private Path resolve(String fileName) {
        if (fileName == null || !fileName.matches("[0-9a-fA-F-]{36}\\.(png|jpg)")) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "La imagen de la terminal no existe.");
        }
        Path path = directory.resolve(fileName).normalize();
        if (!path.startsWith(directory)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "La imagen de la terminal no existe.");
        }
        return path;
    }

    private ResponseStatusException invalidImage() {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "La imagen debe ser PNG o JPG y no superar 2048 × 2048 píxeles.");
    }
}
