export const placementPolicy = {
  allowed(platform, region = 'RU') { return region !== 'RU' || !/instagram|инстаграм|facebook|фейсбук/i.test(String(platform)); },
  platforms(person) { return [...new Set((person.channels || []).map(p => /^(vk|vk video|vk видео)$/i.test(p) ? 'VK Видео' : /^shorts$/i.test(p) ? 'YouTube Shorts' : p))].filter(p => this.allowed(p)); },
  formats(person) { return person.formats?.length ? person.formats : this.platforms(person).some(p => /видео|shorts|youtube/i.test(p)) ? ['Видео', 'Пост'] : ['Пост', 'Обзор']; },
  note: 'РФ · Instagram недоступен для заказа рекламы. Для разрешенных площадок согласуйте маркировку и передачу данных в ЕРИР.',
};
