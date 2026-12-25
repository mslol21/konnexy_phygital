import type { InviteThemeId } from '@/types/convites';

export interface InviteThemeDefinition {
  id: InviteThemeId;
  label: string;
  badge: string;
  shortDescription: string;
  defaultTitle: string;
  defaultMessage: string;
  skyTop: string;
  skyBottom: string;
  glowColor: string;
  accentColor: string;
  secondaryAccent: string;
  windowLitColor: string;
  sceneImage: string;
  ogBgStart: string;
  ogBgEnd: string;
  buildTouch2Speech: (storeName: string, senderName: string) => string;
  buildTouch3Speech: (
    storeName: string,
    title: string,
    message: string,
    eventDate: string | null
  ) => string;
}

export const INVITE_THEMES: Record<InviteThemeId, InviteThemeDefinition> = {
  inauguracao: {
    id: 'inauguracao',
    label: 'Inauguração',
    badge: 'Grande Abertura',
    shortDescription: 'Fachada à noite acendendo as vitrines com clima de estreia.',
    defaultTitle: 'Você é nosso convidado especial!',
    defaultMessage:
      'Estamos abrindo nossas portas com muito carinho e queremos celebrar este momento com você na nossa loja.',
    skyTop: '#060B18',
    skyBottom: '#131F3D',
    glowColor: '#F59E0B',
    accentColor: '#FBBF24',
    secondaryAccent: '#F97316',
    windowLitColor: '#FDE68A',
    sceneImage: '/convites/scene-inauguracao.jpg',
    ogBgStart: '#0B132B',
    ogBgEnd: '#1E293B',
    buildTouch2Speech: (storeName, senderName) =>
      `${senderName} preparou uma surpresa especial de inauguração na ${storeName}! Olha só as luzes se acendendo... Agora toque no presente!`,
    buildTouch3Speech: (storeName, title, message, eventDate) =>
      `${title}. ${message}${eventDate ? ` Esperamos você em ${eventDate}.` : ''} Assinado, ${storeName}. Agora envie com seu nome no WhatsApp!`
  },
  aniversario: {
    id: 'aniversario',
    label: 'Aniversário da Loja',
    badge: 'Comemoração',
    shortDescription: 'Fachada festiva com luzes coloridas, confetes e celebração.',
    defaultTitle: 'Estamos comemorando com você!',
    defaultMessage:
      'Mais um ano de história ao seu lado! Venha comemorar o aniversário da nossa loja e aproveitar esse momento especial.',
    skyTop: '#120824',
    skyBottom: '#261447',
    glowColor: '#EC4899',
    accentColor: '#F472B6',
    secondaryAccent: '#FBBF24',
    windowLitColor: '#FBCFE8',
    sceneImage: '/convites/scene-aniversario.jpg',
    ogBgStart: '#1A0B2E',
    ogBgEnd: '#3B1D60',
    buildTouch2Speech: (storeName, senderName) =>
      `${senderName} trouxe um convite de festa da ${storeName}! A fachada acabou de iluminar... Toque no presente para abrir a comemoração!`,
    buildTouch3Speech: (storeName, title, message, eventDate) =>
      `${title}. ${message}${eventDate ? ` Data especial: ${eventDate}.` : ''} Com carinho, ${storeName}. Compartilhe com seu nome agora!`
  },
  natal: {
    id: 'natal',
    label: 'Natal',
    badge: 'Magia de Natal',
    shortDescription: 'Neve caindo, árvore iluminada e estrela brilhando na noite.',
    defaultTitle: 'Feliz Natal da nossa família para a sua!',
    defaultMessage:
      'Que a magia do Natal ilumine sua casa e seu ano. Preparamos esse carinho especial para lembrar de você neste fim de ano.',
    skyTop: '#051512',
    skyBottom: '#0F2E27',
    glowColor: '#EF4444',
    accentColor: '#FBBF24',
    secondaryAccent: '#10B981',
    windowLitColor: '#FEF08A',
    sceneImage: '/convites/scene-natal.jpg',
    ogBgStart: '#062019',
    ogBgEnd: '#143D33',
    buildTouch2Speech: (storeName, senderName) =>
      `A magia do Natal chegou pela ${storeName} com o carinho de ${senderName}! A árvore acendeu... Toque no presente para revelar sua mensagem!`,
    buildTouch3Speech: (storeName, title, message, eventDate) =>
      `${title}. ${message}${eventDate ? ` Nos vemos em ${eventDate}.` : ''} Boas festas, ${storeName}. Coloque seu nome e envie no WhatsApp!`
  },
  clube: {
    id: 'clube',
    label: 'Convite do Clube',
    badge: 'Clube de Vantagens',
    shortDescription: 'Atmosfera VIP para convidar clientes ao clube de fidelidade e prêmios.',
    defaultTitle: 'Convite para o nosso Clube de Fidelidade!',
    defaultMessage:
      'Passe na nossa loja, acumule seus carimbos a cada visita e aproveite surpresas pensadas especialmente para quem faz parte do nosso clube.',
    skyTop: '#040C18',
    skyBottom: '#0B1F3A',
    glowColor: '#00C8FF',
    accentColor: '#00C8FF',
    secondaryAccent: '#00C2A8',
    windowLitColor: '#A5F3FC',
    sceneImage: '/convites/scene-clube.jpg',
    ogBgStart: '#07111F',
    ogBgEnd: '#0B1F3A',
    buildTouch2Speech: (storeName, senderName) =>
      `${senderName} convidou você para o Clube da ${storeName}! Vem juntar carimbos e concorrer a surpresas... Toque no presente para abrir!`,
    buildTouch3Speech: (storeName, title, message, eventDate) =>
      `${title}. ${message}${eventDate ? ` Esperamos sua visita em ${eventDate}.` : ''} Assinado, ${storeName}. Envie com seu nome no WhatsApp!`
  }
};

export const INVITE_THEME_LIST: InviteThemeDefinition[] = [
  INVITE_THEMES.inauguracao,
  INVITE_THEMES.aniversario,
  INVITE_THEMES.natal,
  INVITE_THEMES.clube
];

/**
 * Higieniza o nome do remetente vindo via ?de= para evitar HTML/URLs ou textos longos.
 */
export function sanitizeSenderParam(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>`"'\\]/g, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);

  return cleaned.length >= 2 ? cleaned : null;
}

export function isDefaultInviteTitleOrMessage(
  themeId: InviteThemeId,
  title: string,
  message: string
): { isDefaultTitle: boolean; isDefaultMessage: boolean } {
  const def = INVITE_THEMES[themeId];
  return {
    isDefaultTitle: !title.trim() || title.trim() === def.defaultTitle,
    isDefaultMessage: !message.trim() || message.trim() === def.defaultMessage
  };
}
