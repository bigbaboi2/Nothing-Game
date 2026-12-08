// Bilingual dictionary (English default, live Vietnamese toggle) for Leafpath UI.

export const DICT = {
  en: {
    brand: 'Leafpath',
    tagline: 'Living Watercolor Exploration',
    loading: {
      boot: 'Awakening the living world...',
      assets: 'Loading watercolor models & textures...',
      terrain: 'Weaving endless terrain...',
      forest: 'Planting swaying forests & meadows...',
      book: 'Preparing world ground canvas...',
      trees: 'Arranging trees & grass around spawn...',
      shaders: 'Compiling visual shaders...',
      firstFrame: 'Warming the first frame...',
      ready: 'Ready to wander!',
      failed: 'Unable to initialize Leafpath',
      unknownErr: 'Unknown WebGL error',
      reload: 'Reload Page',
    },
    menu: {
      continue: 'Continue',
      newGame: 'New Game',
      load: 'Load',
      settings: 'Settings',
      help: 'Help',
      back: 'Back',
      resume: 'Resume',
      quitToMenu: 'Quit to Main Menu',
      pausedTitle: 'Paused',
      pausedSubtitle: 'Rendering paused to save power',
      continueMeta: '{biome} · {cells} tiles',
      noSaveYet: 'No saved journey yet',
      musicOn: 'Music: On',
      musicOff: 'Music: Off',
      musicPrompt: 'Click to enable music',
    },
    load: {
      title: 'Saved Journeys',
      empty: 'No saved journeys found. Start a New Game to begin exploring.',
      loadBtn: 'Load',
      deleteBtn: 'Delete',
      confirmDelete: 'Confirm?',
      cancelBtn: 'Cancel',
      journeyPrefix: 'Journey',
      explored: '{n} explored',
      playtime: 'Time {t}',
      activeTag: 'Current',
    },
    biomes: {
      heartland: 'Heartland',
      desert: 'Desert',
      snow: 'Snowfield',
      blossom: 'Blossom Grove',
      pinewood: 'Pinewood',
    },
    settings: {
      title: 'Settings',
      audioTitle: 'Audio',
      muteAll: 'Mute All Audio',
      masterVol: 'Master Volume',
      musicEnabled: 'Background Music',
      musicVol: 'Music Volume',
      sfxVol: 'Nature & Leaf SFX',
      graphicsTitle: 'Graphics',
      quality: 'Quality Preset',
      qualityLow: 'Low',
      qualityMed: 'Medium',
      qualityHigh: 'High',
      shadows: 'Shadows',
      postFx: 'Post-Processing',
      dof: 'Depth of Field',
      showFps: 'Show FPS Counter',
      generalTitle: 'General',
      language: 'Language',
      freecam: 'Free Camera Orbit / Zoom',
    },
    help: {
      title: 'How to Explore',
      intro: 'Wander freely as Konoha, a living leaf spirit drifting across an endless watercolor world.',
      controls: [
        ['WASD / Arrows', 'Move across the world'],
        ['Left Click / Drag', 'Plant a guiding sprout to walk toward'],
        ['Shift (Hold)', 'Dash / Run faster'],
        ['Ctrl (Tap)', 'Toggle gentle stroll speed'],
        ['Space', 'Jump (Hold in air to glide)'],
        ['M', 'Open / Close World Map'],
        ['V', 'Switch camera angle'],
        ['N', 'Toggle Day / Night'],
        ['Esc', 'Pause & save power'],
      ],
    },
    map: {
      close: 'Close Map (M / Esc)',
      recenter: 'Center on Konoha',
      zoomIn: 'Zoom In',
      zoomOut: 'Zoom Out',
    },
  },
  vi: {
    brand: 'Leafpath',
    tagline: 'Hành Trình Màu Nước Sống Động',
    loading: {
      boot: 'Đang đánh thức thế giới màu nước...',
      assets: 'Đang tải mô hình & chất liệu màu nước...',
      terrain: 'Đang dệt địa hình vô tận...',
      forest: 'Đang trồng rừng cây & thảm cỏ...',
      book: 'Đang chuẩn bị bề mặt thế giới...',
      trees: 'Đang sắp xếp cây cối quanh điểm xuất phát...',
      shaders: 'Đang biên dịch shader đồ họa...',
      firstFrame: 'Đang khởi tạo khung hình đầu tiên...',
      ready: 'Sẵn sàng khám phá!',
      failed: 'Không thể khởi tạo trò chơi',
      unknownErr: 'Lỗi WebGL không xác định',
      reload: 'Tải lại trang',
    },
    menu: {
      continue: 'Tiếp tục',
      newGame: 'Chơi mới',
      load: 'Tải hành trình',
      settings: 'Cài đặt',
      help: 'Hướng dẫn',
      back: 'Quay lại',
      resume: 'Tiếp tục chơi',
      quitToMenu: 'Về màn hình chính',
      pausedTitle: 'Tạm dừng',
      pausedSubtitle: 'Đã dừng render để tiết kiệm GPU',
      continueMeta: '{biome} · {cells} ô',
      noSaveYet: 'Chưa có hành trình đã lưu',
      musicOn: 'Nhạc nền: Bật',
      musicOff: 'Nhạc nền: Tắt',
      musicPrompt: 'Nhấn để bật nhạc nền',
    },
    load: {
      title: 'Hành trình đã lưu',
      empty: 'Chưa có bản lưu nào. Hãy chọn Chơi mới để bắt đầu khám phá.',
      loadBtn: 'Tải',
      deleteBtn: 'Xóa',
      confirmDelete: 'Xác nhận?',
      cancelBtn: 'Hủy',
      journeyPrefix: 'Hành trình',
      explored: '{n} vùng',
      playtime: 'Chơi {t}',
      activeTag: 'Hiện tại',
    },
    biomes: {
      heartland: 'Đồng bằng',
      desert: 'Sa mạc',
      snow: 'Vùng tuyết',
      blossom: 'Rừng anh đào',
      pinewood: 'Rừng thông',
    },
    settings: {
      title: 'Cài đặt',
      audioTitle: 'Âm thanh',
      muteAll: 'Tắt toàn bộ âm thanh',
      masterVol: 'Âm lượng tổng',
      musicEnabled: 'Nhạc nền',
      musicVol: 'Âm lượng nhạc',
      sfxVol: 'Âm thanh lá & thiên nhiên',
      graphicsTitle: 'Đồ họa',
      quality: 'Mức đồ họa',
      qualityLow: 'Thấp',
      qualityMed: 'Trung bình',
      qualityHigh: 'Cao',
      shadows: 'Đổ bóng',
      postFx: 'Hiệu ứng hậu kỳ',
      dof: 'Độ sâu trường ảnh (DoF)',
      showFps: 'Hiện bộ đếm FPS',
      generalTitle: 'Chung',
      language: 'Ngôn ngữ',
      freecam: 'Camera tự do (cuộn / chuột phải)',
    },
    help: {
      title: 'Hướng dẫn cơ bản',
      intro: 'Tự do phiêu lưu cùng tinh linh lá Konoha qua các vùng đất màu nước bất tận.',
      controls: [
        ['WASD / Mũi tên', 'Di chuyển quanh thế giới'],
        ['Chuột trái / Kéo', 'Gieo mầm dẫn đường để tự bước tới'],
        ['Giữ Shift', 'Chạy nhanh'],
        ['Nhấn Ctrl', 'Bật / tắt đi dạo chậm'],
        ['Space', 'Nhảy (Giữ trên không để lướt)'],
        ['M', 'Mở / đóng Bản đồ thế giới'],
        ['V', 'Đổi góc nhìn camera'],
        ['N', 'Chuyển Ngày / Đêm'],
        ['Esc', 'Tạm dừng & tiết kiệm GPU'],
      ],
    },
    map: {
      close: 'Đóng bản đồ (M / Esc)',
      recenter: 'Về vị trí Konoha',
      zoomIn: 'Phóng to',
      zoomOut: 'Thu nhỏ',
    },
  },
};

export function createI18n(initialLang = 'en') {
  let lang = DICT[initialLang] ? initialLang : 'en';
  const listeners = new Set();

  function get(path, vars = null) {
    const parts = path.split('.');
    let cur = DICT[lang];
    for (const p of parts) {
      if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
      else { cur = undefined; break; }
    }
    if (cur === undefined) {
      cur = DICT.en;
      for (const p of parts) {
        if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
        else { cur = path; break; }
      }
    }
    if (typeof cur === 'string' && vars) {
      return cur.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
    }
    return cur;
  }

  return {
    get lang() { return lang; },
    setLang(next) {
      const normalized = DICT[next] ? next : 'en';
      if (normalized === lang) return;
      lang = normalized;
      for (const fn of listeners) fn(lang);
    },
    t: get,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
