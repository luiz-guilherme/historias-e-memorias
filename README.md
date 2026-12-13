# Coletânia – Histórias e Memórias da Turma do 5º Ano

Site estático (HTML, CSS e JavaScript) para ler online e baixar o livro e a capa.
Funciona direto no **GitHub Pages**, sem build e sem servidor.

## Estrutura

```
index.html
css/style.css
js/app.js
assets/
  pdf/livro-coletania.pdf     ← miolo do livro (40 páginas)
  pdf/capa-coletania.pdf      ← capa (frente e verso)
  img/capa-frente.jpg         ← imagem da capa para o site
  img/capa-completa.jpg
```

## Publicar no GitHub Pages

1. Crie um repositório no GitHub (ex.: `coletania`).
2. Na pasta do projeto:
   ```bash
   git init
   git add .
   git commit -m "Site da Coletânia"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/coletania.git
   git push -u origin main
   ```
3. No GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   escolha `main` e a pasta `/ (root)`, e salve.
4. Em alguns minutos o site fica em `https://SEU-USUARIO.github.io/coletania/`.

## Testar no computador

Abra um terminal na pasta do projeto e rode:

```bash
python3 -m http.server 8000
```

Depois acesse http://localhost:8000. (Não abra o `index.html` com duplo clique:
o navegador bloqueia o carregamento dos PDFs por `file://`.)

## Editar o sumário

A lista de histórias, autores e páginas está no começo do `js/app.js` (constante `STORIES`).

## Observações

- O leitor usa o [PDF.js](https://mozilla.github.io/pdf.js/) via CDN (cdnjs), então precisa de internet.
  Se ele não carregar, o site mostra links para abrir ou baixar o PDF.
- Para trocar o livro por uma nova versão, substitua `assets/pdf/livro-coletania.pdf` mantendo o mesmo nome.
