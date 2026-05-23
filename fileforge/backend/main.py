import shutil
from pathlib import Path
from tempfile import mkdtemp
from typing import Callable

import img2pdf
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from starlette.background import BackgroundTask
from fastapi.responses import FileResponse
from PIL import Image, UnidentifiedImageError


app = FastAPI(
    title="FileForge API",
    description="Local file conversion API for the FileForge MVP.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)

MAX_FILE_SIZE = 25 * 1024 * 1024
SUPPORTED_CONVERSIONS = {
    "jpg-to-pdf": {
        "input_formats": {"JPEG"},
        "input_extensions": {".jpg", ".jpeg"},
        "output_extension": ".pdf",
        "media_type": "application/pdf",
    },
    "png-to-jpg": {
        "input_formats": {"PNG"},
        "input_extensions": {".png"},
        "output_extension": ".jpg",
        "media_type": "image/jpeg",
    },
}


def save_upload(file: UploadFile, destination: Path) -> None:
    total = 0
    with destination.open("wb") as buffer:
        while chunk := file.file.read(1024 * 1024):
            total += len(chunk)
            if total > MAX_FILE_SIZE:
                raise HTTPException(
                    status_code=413,
                    detail="O arquivo excede o limite de 25 MB.",
                )
            buffer.write(chunk)


def validate_image(path: Path, conversion_key: str) -> None:
    conversion = SUPPORTED_CONVERSIONS[conversion_key]
    extension = path.suffix.lower()

    if extension not in conversion["input_extensions"]:
        allowed = ", ".join(sorted(conversion["input_extensions"]))
        raise HTTPException(
            status_code=400,
            detail=f"Formato inválido para esta conversão. Envie um arquivo {allowed}.",
        )

    try:
        with Image.open(path) as image:
            image.verify()
            if image.format not in conversion["input_formats"]:
                raise HTTPException(
                    status_code=400,
                    detail="O conteúdo do arquivo não corresponde ao formato selecionado.",
                )
    except UnidentifiedImageError as exc:
        raise HTTPException(
            status_code=400,
            detail="Não foi possível ler a imagem enviada.",
        ) from exc


def convert_jpg_to_pdf(input_path: Path, output_path: Path) -> None:
    output_path.write_bytes(img2pdf.convert(str(input_path)))


def convert_png_to_jpg(input_path: Path, output_path: Path) -> None:
    with Image.open(input_path) as image:
        background = Image.new("RGB", image.size, (255, 255, 255))
        if image.mode in ("RGBA", "LA"):
            background.paste(image, mask=image.getchannel("A"))
        else:
            background.paste(image.convert("RGB"))
        background.save(output_path, "JPEG", quality=92, optimize=True)


CONVERTERS: dict[str, Callable[[Path, Path], None]] = {
    "jpg-to-pdf": convert_jpg_to_pdf,
    "png-to-jpg": convert_png_to_jpg,
}


@app.get("/")
def healthcheck() -> dict[str, str]:
    return {"status": "ok", "service": "FileForge API"}


@app.post("/convert")
async def convert_file(
    conversion: str = Form(...),
    file: UploadFile = File(...),
) -> FileResponse:
    if conversion not in SUPPORTED_CONVERSIONS:
        raise HTTPException(
            status_code=400,
            detail="Conversão indisponível neste MVP.",
        )

    original_name = Path(file.filename or "arquivo")
    if not original_name.suffix:
        raise HTTPException(
            status_code=400,
            detail="Envie um arquivo com extensão válida.",
        )

    temp_path = Path(mkdtemp(prefix="fileforge_"))
    input_path = temp_path / f"input{original_name.suffix.lower()}"
    output_extension = SUPPORTED_CONVERSIONS[conversion]["output_extension"]
    output_name = f"{original_name.stem}{output_extension}"
    output_path = temp_path / output_name

    try:
        save_upload(file, input_path)
        validate_image(input_path, conversion)
        CONVERTERS[conversion](input_path, output_path)
    except HTTPException:
        shutil.rmtree(temp_path, ignore_errors=True)
        raise
    except Exception as exc:
        shutil.rmtree(temp_path, ignore_errors=True)
        raise HTTPException(
            status_code=500,
            detail="Não foi possível converter o arquivo. Tente novamente.",
        ) from exc
    finally:
        await file.close()

    if not output_path.exists():
        shutil.rmtree(temp_path, ignore_errors=True)
        raise HTTPException(
            status_code=500,
            detail="A conversão falhou antes de gerar o arquivo final.",
        )

    return FileResponse(
        path=output_path,
        media_type=SUPPORTED_CONVERSIONS[conversion]["media_type"],
        filename=output_name,
        background=BackgroundTask(shutil.rmtree, temp_path, ignore_errors=True),
    )
