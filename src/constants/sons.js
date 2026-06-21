export const sons = [
  {
    id: 'mixkit_urgent_simple_tone_loop_2976',
    nome: 'Alerta urgente',
    arquivo: 'mixkit_urgent_simple_tone_loop_2976.wav',
    recurso: require('../../assets/sounds/mixkit_urgent_simple_tone_loop_2976.wav'),
  },
  {
    id: 'mixkit_magic_notification_ring_2344',
    nome: 'Notificação mágica',
    arquivo: 'mixkit_magic_notification_ring_2344.wav',
    recurso: require('../../assets/sounds/mixkit_magic_notification_ring_2344.wav'),
  },
  {
    id: 'mixkit_on_hold_ringtone_1361',
    nome: 'Chamada em espera',
    arquivo: 'mixkit_on_hold_ringtone_1361.wav',
    recurso: require('../../assets/sounds/mixkit_on_hold_ringtone_1361.wav'),
  },
  {
    id: 'mixkit_marimba_waiting_ringtone_1360',
    nome: 'Marimba espera',
    arquivo: 'mixkit_marimba_waiting_ringtone_1360.wav',
    recurso: require('../../assets/sounds/mixkit_marimba_waiting_ringtone_1360.wav'),
  },
  {
    id: 'mixkit_signal_alert_771',
    nome: 'Sinal de alerta',
    arquivo: 'mixkit_signal_alert_771.wav',
    recurso: require('../../assets/sounds/mixkit_signal_alert_771.wav'),
  },
  {
    id: 'mixkit_marimba_ringtone_1359',
    nome: 'Marimba',
    arquivo: 'mixkit_marimba_ringtone_1359.wav',
    recurso: require('../../assets/sounds/mixkit_marimba_ringtone_1359.wav'),
  },
  {
    id: 'mixkit_waiting_ringtone_1354',
    nome: 'Toque de espera',
    arquivo: 'mixkit_waiting_ringtone_1354.wav',
    recurso: require('../../assets/sounds/mixkit_waiting_ringtone_1354.wav'),
  },
];

export const mapaSons = Object.fromEntries(sons.map((som) => [som.arquivo, som.recurso]));
