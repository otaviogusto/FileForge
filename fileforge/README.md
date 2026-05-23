# FileForge

FileForge e um MVP full stack para converter arquivos localmente com uma interface visual moderna e uma API FastAPI simples.

## Conversoes disponiveis no MVP

- JPG para PDF
- PNG para JPG

A arquitetura ja deixa espaco para novas conversoes, como WEBP para PNG e MP4 para GIF.

## Estrutura

```text
fileforge/
  backend/
    main.py
    requirements.txt
  frontend/
    index.html
    style.css
    script.js
  README.md
```

## Dependencias

- Python 3.10+
- FastAPI
- Uvicorn
- Pillow
- img2pdf
- FFmpeg para futuras conversoes de video

## Instalar o backend

```bash
cd fileforge/backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Se o Windows mostrar erro de permissao no cache do `pip`, use:

```bash
pip install --no-cache-dir -r requirements.txt
```

No macOS ou Linux:

```bash
source .venv/bin/activate
pip install -r requirements.txt
```

## Rodar a API

```bash
cd fileforge/backend
uvicorn main:app --reload
```

A API ficara disponivel em:

```text
http://127.0.0.1:8000
```

Endpoint principal:

```text
POST /convert
```

Campos do formulario:

- `conversion`: `jpg-to-pdf` ou `png-to-jpg`
- `file`: arquivo enviado

## Rodar o frontend

Abra o arquivo abaixo no navegador:

```text
fileforge/frontend/index.html
```

O frontend usa `fetch` para chamar:

```text
http://127.0.0.1:8000/convert
```

Por isso, mantenha o backend rodando antes de converter arquivos.

## Instalar FFmpeg

O FFmpeg ainda nao e necessario para as duas conversoes iniciais, mas sera usado para MP4 para GIF.

Windows com winget:

```bash
winget install Gyan.FFmpeg
```

Windows com Chocolatey:

```bash
choco install ffmpeg
```

macOS com Homebrew:

```bash
brew install ffmpeg
```

Ubuntu/Debian:

```bash
sudo apt update
sudo apt install ffmpeg
```

Depois confirme:

```bash
ffmpeg -version
```

## Validacoes implementadas

- Limite de 25 MB por arquivo
- Validacao de extensao no frontend e backend
- Validacao do conteudo real da imagem no backend
- Mensagens amigaveis de erro
- Arquivos temporarios criados por conversao
- Limpeza dos temporarios apos envio da resposta
- Download automatico apos conversao bem-sucedida
