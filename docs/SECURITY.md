# Segurança e privacidade do site

## Verificação de metadados de imagens

Execute na raiz do repositório:

```bash
python scripts/check-image-metadata.py
python scripts/check-image-metadata.py --self-test
```

O primeiro comando verifica as imagens versionadas e retorna erro quando encontra um bloco EXIF GPS ou marcadores textuais de coordenadas. O segundo cria uma imagem temporária com GPS, confirma que ela é detectada e a remove automaticamente. O script somente lê as imagens do projeto: não altera nem recomprime arquivos.

A workflow `.github/workflows/image-metadata.yml` executa as duas verificações em pushes e pull requests.

## Content Security Policy

O site usa uma CSP por elemento `meta`, compatível com a hospedagem estática do GitHub Pages. Ela restringe scripts, imagens, objetos, frames e URLs-base; mantém somente as origens necessárias para as fontes do Google; e permite o envio do formulário exclusivamente para `https://api.web3forms.com`. Na home, a CSP também libera `hcaptcha.com` e `*.hcaptcha.com` em `script-src`, `style-src`, `connect-src` e `frame-src`, conforme a documentação do hCaptcha.

As fontes do Google foram avaliadas e mantidas por enquanto para preservar a tipografia existente sem adicionar vários arquivos de fonte ao repositório. Além do hCaptcha do formulário, elas são as únicas dependências visuais carregadas de terceiros e estão limitadas na CSP a `fonts.googleapis.com` e `fonts.gstatic.com`. Se a prioridade passar a ser funcionamento totalmente independente de terceiros, o próximo passo é baixar somente os pesos usados, registrar suas licenças e substituir os links por declarações locais `@font-face`.

O Tomatino (`tomatino/index.html`) é um arquivo único com CSS e JS inline. O script é liberado na CSP pelo hash SHA-256 do seu conteúdo, e os estilos inline usam `'unsafe-inline'`. Sempre que o `<script>` da página mudar, atualize o hash:

```bash
python scripts/csp-hash.py tomatino/index.html
python scripts/csp-hash.py --check tomatino/index.html
```

O GitHub Pages não permite configurar cabeçalhos HTTP arbitrários diretamente pelo repositório. Diretivas que dependem de cabeçalho, como `frame-ancestors`, e proteções como HSTS exigem um proxy/CDN configurável ou outra hospedagem. A política atual restringe `frame-src` (na home, somente ao hCaptcha), mas isso não substitui `frame-ancestors` contra incorporação da página por terceiros.

## Web3Forms

O `access_key` presente no HTML é um identificador público necessário para o formulário, não uma credencial secreta. O honeypot `botcheck` permanece ativo.

O hCaptcha está ativado como obrigatório no painel do Web3Forms, e o widget fica no formulário da home. Os dois precisam andar juntos: com a exigência ativa e sem o widget, todo envio falha com "hCaptcha Token is mandatory for this form". O `data-sitekey` no HTML é a chave pública compartilhada do Web3Forms para o plano gratuito, não um segredo.

O script do hCaptcha só é carregado quando o visitante abre o formulário. O desafio é renderizado dentro do `<dialog>` porque, no `body`, ficaria inacessível atrás do modal.

A restrição por domínio depende do plano e de configuração manual no painel do Web3Forms, e não foi aplicada.
