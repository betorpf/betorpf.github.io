document.getElementById('ano').textContent = new Date().getFullYear();

const contactDialog = document.getElementById('contato');
let contactOpener = null;

// hCaptcha: exigido pelo Web3Forms. Só é carregado quando o formulário é aberto.
const contactForm = contactDialog.querySelector('.contact-form');
const captchaBox = document.getElementById('contact-captcha');
const captchaChallenge = document.getElementById('contact-captcha-challenge');
const captchaStatus = document.getElementById('contact-captcha-status');
const captchaMessages = {
  loading: 'A verificação ainda está carregando. Aguarde um instante e tente de novo.',
  missing: 'Marque a verificação “Sou humano” antes de enviar.',
  failed: 'Não foi possível carregar a verificação. Desative bloqueadores de conteúdo para este site e recarregue a página.',
};
let captchaScript = null;
let captchaId = null;
let captchaTheme = null;
let captchaFailed = false;

const toggleChallenge = (open) => {
  captchaChallenge.classList.toggle('is-open', open);
  if (open) captchaChallenge.scrollIntoView({ block: 'nearest' });
};

const renderCaptcha = () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  if (captchaId !== null) {
    if (theme === captchaTheme) return;
    window.hcaptcha.remove(captchaId);
    toggleChallenge(false);
  }

  captchaTheme = theme;
  captchaId = window.hcaptcha.render(captchaBox, {
    sitekey: captchaBox.dataset.sitekey,
    theme,
    size: captchaBox.clientWidth < 303 ? 'compact' : 'normal',
    hl: 'pt-BR',
    // Dentro do <dialog>: no body, o desafio ficaria inerte atrás do modal.
    'challenge-container': captchaChallenge.id,
    callback: () => {
      toggleChallenge(false);
      captchaStatus.textContent = '';
    },
    'open-callback': () => toggleChallenge(true),
    'close-callback': () => toggleChallenge(false),
    'chalexpired-callback': () => toggleChallenge(false),
    'error-callback': () => toggleChallenge(false),
  });
};

window.onContactCaptchaLoad = () => {
  captchaFailed = false;
  captchaStatus.textContent = '';
  if (contactDialog.open) renderCaptcha();
};

const prepareCaptcha = () => {
  if (window.hcaptcha?.render) {
    renderCaptcha();
    return;
  }
  if (captchaScript) return;

  captchaScript = document.createElement('script');
  captchaScript.src = 'https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=off&onload=onContactCaptchaLoad';
  captchaScript.async = true;
  captchaScript.addEventListener('error', () => {
    captchaScript.remove();
    captchaScript = null;
    captchaFailed = true;
    captchaStatus.textContent = captchaMessages.failed;
  });
  document.head.append(captchaScript);
};

contactForm.addEventListener('submit', (event) => {
  if (captchaId !== null && window.hcaptcha.getResponse(captchaId)) return;

  event.preventDefault();
  captchaStatus.textContent = captchaId !== null
    ? captchaMessages.missing
    : captchaFailed ? captchaMessages.failed : captchaMessages.loading;
});

// Ao voltar pelo histórico, o token anterior já foi usado.
window.addEventListener('pageshow', (event) => {
  if (event.persisted && captchaId !== null) window.hcaptcha.reset(captchaId);
});

const openContactDialog = (event) => {
  if (contactDialog.open) return;

  contactOpener = event?.currentTarget instanceof HTMLElement
    ? event.currentTarget
    : document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

  contactDialog.showModal();
  prepareCaptcha();
};

document.querySelectorAll('[data-open-contact]').forEach((button) => {
  button.addEventListener('click', openContactDialog);
});

document.querySelector('[data-close-contact]').addEventListener('click', () => {
  contactDialog.close();
});

contactDialog.addEventListener('click', (event) => {
  if (event.target === contactDialog) contactDialog.close();
});

contactDialog.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;

  const focusable = [...contactDialog.querySelectorAll('button, input:not([type="hidden"]):not([tabindex="-1"]), textarea, a[href]')]
    .filter((element) => !element.disabled && element.getClientRects().length > 0);
  const first = focusable[0];
  const last = focusable.at(-1);

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

contactDialog.addEventListener('close', () => {
  if (window.location.hash === '#contato') {
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  if (contactOpener?.isConnected) contactOpener.focus();
  contactOpener = null;
});

if (window.location.hash === '#contato') openContactDialog();
window.addEventListener('hashchange', () => {
  if (window.location.hash === '#contato') openContactDialog();
});
