export const COLORS = {
  // Brand & Teams Accent
  primary: '#5B5FC7',
  primaryDark: '#4F52B2',
  primaryLight: '#E8E9FF',
  primarySoftDark: '#2F3161',
  orange: '#FF6A13',
  orangeLight: '#FFEFEB',

  // Ecosystem Brands
  brands: {
    wegrow: {
      id: 'wegrow',
      name: 'WeGrow',
      color: '#2F7D4F',
      bgLight: '#E8F5E9',
      bgDark: '#1B3E29',
    },
    skillcampus: {
      id: 'skillcampus',
      name: 'SkillCampus',
      color: '#3A47C4',
      bgLight: '#EBF0FF',
      bgDark: '#1E2465',
    },
    bschool: {
      id: 'bschool',
      name: 'BSchool',
      color: '#8E2C3C',
      bgLight: '#FDF0F2',
      bgDark: '#48151D',
    },
  },

  // Presence Statuses
  status: {
    available: '#6BB700',
    busy: '#C4314B',
    dnd: '#C4314B',
    away: '#FFAA44',
    brb: '#FFAA44',
    offline: '#8A8A8A',
  },

  // Calling Colors
  call: {
    accept: '#2F7D4F',
    reject: '#C4314B',
    activeBg: '#111214',
    cardBg: '#1B1C20',
  },

  // Dark Theme
  dark: {
    background: '#121212',
    surface: '#181818',
    card: '#202020',
    cardHover: '#282828',
    border: '#2A2A2A',
    borderLight: '#333333',
    text: '#F5F5F7',
    textSecondary: '#A0A0A5',
    textMuted: '#6E6E73',
    inputBg: '#242424',
    railBg: '#141414',
    headerBg: '#181818',
    bubbleSent: '#5B5FC7',
    bubbleReceived: '#282828',
    reactionBg: '#2A2A2A',
    tabBarBg: '#161616',
    activeTab: '#9EA2FF',
    inactiveTab: '#85858A',
  },

  // Light Theme
  light: {
    background: '#F4F6F9',
    surface: '#FFFFFF',
    card: '#FFFFFF',
    cardHover: '#F7F8FA',
    border: '#E2E5EC',
    borderLight: '#ECEEF3',
    text: '#1C1D21',
    textSecondary: '#5A5F6E',
    textMuted: '#8D92A0',
    inputBg: '#F0F2F7',
    railBg: '#EBEBEB',
    headerBg: '#FFFFFF',
    bubbleSent: '#5B5FC7',
    bubbleReceived: '#EBEBEF',
    reactionBg: '#E9EBF0',
    tabBarBg: '#FFFFFF',
    activeTab: '#5B5FC7',
    inactiveTab: '#767885',
  },
};

export const getTheme = (isDark = true) => (isDark ? COLORS.dark : COLORS.light);
