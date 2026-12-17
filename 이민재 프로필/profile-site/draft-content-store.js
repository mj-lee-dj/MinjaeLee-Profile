(() => {
  const key = 'profileDraft.contentV1';
  const collectionKeys = Object.freeze([
    'publications', 'onlineCourses', 'youtubeVideos', 'lectures',
    'awards', 'activities', 'press',
  ]);
  const lectureTopics = Object.freeze([
    'AI', 'Google', 'Canva·에듀테크', '교사 업무·학급경영',
    '학부모·학생 강의', '강사코칭',
  ]);
  const fields = Object.freeze({
    publications: ['title', 'publisher', 'year', 'description', 'previewDesc', 'link', 'images', 'tags', 'visible'],
    onlineCourses: ['title', 'platform', 'credit', 'link', 'images', 'visible'],
    youtubeVideos: ['title', 'link', 'images', 'visible'],
    lectures: ['title', 'org', 'year', 'category', 'topic', 'link', 'images', 'highlight', 'visible'],
    awards: ['title', 'org', 'year', 'link', 'visible'],
    activities: ['title', 'period', 'link', 'visible'],
    press: ['title', 'source', 'date', 'previewDesc', 'link', 'images', 'visible'],
  });
  const clone = (value) => structuredClone(value);
  const sourcePersonal = clone(profileData.personal || {});
  const sourceCollections = Object.fromEntries(collectionKeys.map((section) => [section, clone(profileData[section] || [])]));
  const source = Object.freeze({ personal: clone(sourcePersonal), ...clone(sourceCollections) });
  const mediaCorrection = Object.freeze({
    id: '2026-10-live-and-lecture-images',
    lectureId: 'lectures_20261013_gemini_notebook_live_1',
    videoId: 'youtubeVideos_20261013_gemini_notebook_live_1',
    imageIds: [
      'lectures_20261007_canva_korea',
      'lectures_20260930_cheongsu_ai_design',
      'lectures_20260929_panam_chromebook',
    ],
  });
  const lectureCategoryCorrection = Object.freeze({
    id: '2026-10-sunam-lecture-audience',
    lectureId: 'l_mskifjabnr1q2',
    topic: '학부모·학생 강의',
    previousTopic: 'Google',
    previousCategory: 'Google/Gemini',
  });
  const text = (value, max = 4000) => String(value ?? '').trim().slice(0, max);
  const url = (value) => {
    const candidate = text(value, 2000);
    return !candidate || /^https?:\/\//i.test(candidate) ? candidate : '';
  };
  const asset = (value) => {
    const candidate = String(value ?? "").trim();
    const pasted = ["data:image/png;base64,", "data:image/jpeg;base64,", "data:image/webp;base64,", "data:image/gif;base64,"]
      .some((prefix) => candidate.startsWith(prefix));
    if (pasted && candidate.length <= 1250000) return candidate;
    const relative = candidate.startsWith("uploads/") || candidate.startsWith("assets/");
    const remote = candidate.startsWith("https://") || candidate.startsWith("http://");
    return relative || remote ? text(candidate, 2000) : "";
  };
  const inferLectureTopic = (item) => {
    const source = `${item?.category || ''} ${item?.title || ''}`.toLowerCase();
    if (/코칭|강사|퍼실리테이션/.test(source)) return '강사코칭';
    if (/학부모|학생|청소년/.test(source)) return '학부모·학생 강의';
    if (/학급|업무|행정|교사/.test(source)) return '교사 업무·학급경영';
    if (/canva|캔바|에듀테크|코드위즈|메타버스/.test(source)) return 'Canva·에듀테크';
    if (/google|구글|gemini|제미나이|notebooklm/.test(source)) return 'Google';
    return 'AI';
  };

  function normalizedImages(item) {
    const candidates = Array.isArray(item?.images) ? item.images : [];
    const image = asset(item?.image);
    return [...new Set([...candidates.map(asset), image].filter(Boolean))].slice(0, 12);
  }

  function normalizeItem(section, item, index) {
    if (!item || typeof item !== 'object') return null;
    const result = {
      id: text(item.id, 120) || `${section}_${Date.now().toString(36)}_${index}`,
      visible: item.visible !== false,
    };
    fields[section].forEach((field) => {
      if (field === 'visible') return;
      if (field === 'link') result.link = url(item.link);
      else if (field === 'images') {
        result.images = normalizedImages(item);
        result.image = result.images[0] || '';
      } else if (field === 'tags') {
        result.tags = (Array.isArray(item.tags) ? item.tags : []).map((tag) => text(tag, 80)).filter(Boolean).slice(0, 12);
      } else if (field === 'highlight') result.highlight = item.highlight === true;
      else result[field] = text(item[field], field === 'previewDesc' || field === 'description' ? 8000 : 1000);
    });
    if (!result.title) return null;
    if (section === 'lectures') {
      if (item.linkLabel) result.linkLabel = text(item.linkLabel, 160);
      result.topic = lectureTopics.includes(result.topic) ? result.topic : inferLectureTopic(result);
      result.category = result.category || result.topic;
    }
    return result;
  }

  function orderLegacyBooks(books) {
    try {
      const parsed = JSON.parse(localStorage.getItem('profileDraft.bookOrder') || 'null');
      if (!Array.isArray(parsed?.order)) return books;
      const byId = new Map(books.map((book) => [book.id, book]));
      return [...parsed.order.map((id) => byId.get(id)).filter(Boolean),
        ...books.filter((book) => !parsed.order.includes(book.id))];
    } catch (error) {
      if (error?.name !== 'SecurityError') console.warn('기존 저서 순서를 읽지 못했습니다.', error);
      return books;
    }
  }

  const newBookId = 'pub_20261125_future_education_trends';
  const newBookMigration = '2026-11-future-education-book';
  function promoteNewBook(books) {
    const book = books.find((item) => item.id === newBookId);
    return book ? [book, ...books.filter((item) => item.id !== newBookId)] : books;
  }

  function reconcileNewBook(state) {
    if (state.contentMigrationIds.includes(newBookMigration)) return state;
    const book = sourceCollections.publications.find((item) => item.id === newBookId);
    if (!book) return state;
    const existing = state.publications.find((item) => item.id === newBookId);
    const sameLink = state.publications.find((item) => item.link === book.link);
    if (existing) state.publications = promoteNewBook(state.publications);
    else if (sameLink) state.publications = [sameLink, ...state.publications.filter((item) => item !== sameLink)];
    else state.publications.unshift(normalizeItem('publications', book, 0));
    state.contentMigrationIds.push(newBookMigration);
    return state;
  }

  function orderDefaultBooks(books) {
    const priorities = [/^Google로 칼퇴/, /제미나이 탐험대/, /구글 탐험대/, /AI 메이커 스케치북/];
    const remaining = [...books];
    const ordered = priorities.map((pattern) => {
      const index = remaining.findIndex((book) => pattern.test(book.title || ""));
      return index < 0 ? null : remaining.splice(index, 1)[0];
    }).filter(Boolean);
    return [...ordered, ...remaining];
  }

  function insert(section, items, item) {
    const next = [...items];
    if (section === 'lectures') next.unshift(item);
    else next.push(item);
    return next;
  }

  function reconcileMediaCorrection(state) {
    if (state.contentMigrationIds.includes(mediaCorrection.id)) return state;
    const video = sourceCollections.youtubeVideos.find((item) => item.id === mediaCorrection.videoId);
    const sourceImagesReady = mediaCorrection.imageIds.every((id) => normalizedImages(sourceCollections.lectures.find((item) => item.id === id)).length === 3);
    if (!video || !sourceImagesReady) return state;
    const youtubeId = (link) => String(link || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/))([\w-]{11})/)?.[1];
    const publishedVideoId = youtubeId(video.link);
    // Relocate only the miscategorized Live record. Keep every other draft edit.
    state.lectures = state.lectures.filter((item) => item.id !== mediaCorrection.lectureId);
    if (!state.youtubeVideos.some((item) => item.id === video.id || (publishedVideoId && youtubeId(item.link) === publishedVideoId))) {
      state.youtubeVideos.unshift(normalizeItem('youtubeVideos', video, 0));
    }
    state.lectures.forEach((item) => {
      if (!mediaCorrection.imageIds.includes(item.id) || item.images.length) return;
      const published = sourceCollections.lectures.find((entry) => entry.id === item.id);
      const images = normalizedImages(published);
      if (images.length) {
        item.images = images;
        item.image = images[0];
      }
    });
    state.contentMigrationIds.push(mediaCorrection.id);
    return state;
  }

  function reconcileNotebookLiveTwo(state, allowAddition = true) {
    const id = '2026-10-gemini-notebook-live-2';
    const videoId = 'youtubeVideos_20261020_gemini_notebook_live_2';
    if (state.contentMigrationIds.includes(id)) return state;
    const published = sourceCollections.youtubeVideos.find((item) => item.id === videoId);
    if (!published) return state;
    const youtubeId = (link) => String(link || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/))([\w-]{11})/)?.[1];
    const publishedId = youtubeId(published.link);
    // Add only the newly published replay to older drafts. Retain their order,
    // edits, visibility and equivalent links; a saved deletion stays deleted.
    // Source-shaped publish payloads have no draft version. Their explicit
    // deletions are authoritative when the admin saves the published result.
    if (allowAddition && !state.youtubeVideos.some((item) => item.id === videoId || (publishedId && youtubeId(item.link) === publishedId))) {
      state.youtubeVideos.unshift(normalizeItem('youtubeVideos', published, 0));
    }
    state.contentMigrationIds.push(id);
    return state;
  }

  function reconcileOctoberMaterials(state, allowAddition = true, seenWatchIds = null) {
    const id = '2026-10-26-lecture-materials';
    if (state.contentMigrationIds.includes(id) && !seenWatchIds) return state;
    const ids = ['youtubeVideos_20261027_gemini_notebook_live_3', 'youtubeVideos_20261007_canva_korea'];
    const published = ids.map((entryId) => sourceCollections.youtubeVideos.find((item) => item.id === entryId));
    if (published.some((item) => !item)) return state;
    const youtubeId = (link) => String(link || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/))([\w-]{11})/)?.[1];
    if (allowAddition) {
      const additions = published.filter((item) => !seenWatchIds?.has(item.id) && !state.youtubeVideos.some((entry) =>
        entry.id === item.id || entry.link === item.link ||
        (item.id === ids[0] && youtubeId(entry.link) === 'x88cs2TdrBY')));
      // Preserve local order, edits and visibility. Only unseen videos are added.
      state.youtubeVideos.unshift(...additions.map((item, index) => normalizeItem('youtubeVideos', item, index)));
      const canvaId = 'lectures_20261007_canva_korea';
      const canva = state.lectures.find((item) => item.id === canvaId);
      const sourceCanva = sourceCollections.lectures.find((item) => item.id === canvaId);
      if (!seenWatchIds?.has(ids[1]) && canva && !canva.link && sourceCanva?.link) canva.link = sourceCanva.link;
    }
    if (!state.contentMigrationIds.includes(id)) state.contentMigrationIds.push(id);
    return state;
  }

  function reconcileNovemberLive(state, seenWatchIds) {
    const videoId = 'youtubeVideos_20261103_gemini_notebook_live_4';
    const published = sourceCollections.youtubeVideos.find((item) => item.id === videoId);
    if (!published || seenWatchIds.has(videoId)) return state;
    const youtubeId = (link) => String(link || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/))([\w-]{11})/)?.[1];
    const broadcastId = youtubeId(published.link);
    if (state.youtubeVideos.some((item) => item.id === videoId || item.link === published.link ||
      (broadcastId && youtubeId(item.link) === broadcastId))) return state;
    // Only the read path adds unseen published content. Explicit saves retain
    // the current source baseline, so later deletions stay deleted. Never write
    // storage while loading or replace existing fields, visibility or order.
    const canvaIndex = state.youtubeVideos.findIndex((item) => item.id === 'youtubeVideos_20261007_canva_korea');
    state.youtubeVideos.splice(canvaIndex < 0 ? 0 : canvaIndex + 1, 0, normalizeItem('youtubeVideos', published, 0));
    return state;
  }

  const decemberWatchIds = [
    'youtubeVideos_20261206_ges_deeper_understanding',
    'youtubeVideos_20261210_rocket_canva_bulk_graduation',
  ];
  function reconcileDecemberWatch(state, seenWatchIds) {
    const youtubeId = (link) => String(link || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/))([\w-]{11})/)?.[1];
    const additions = decemberWatchIds.flatMap((id) => {
      if (seenWatchIds.has(id)) return [];
      const published = sourceCollections.youtubeVideos.find((item) => item.id === id);
      if (!published) return [];
      const broadcastId = youtubeId(published.link);
      if (state.youtubeVideos.some((item) => item.id === id || item.link === published.link ||
        (broadcastId && youtubeId(item.link) === broadcastId))) return [];
      return [normalizeItem('youtubeVideos', published, 0)];
    }).filter(Boolean);
    if (!additions.length) return state;
    const rank = new Map(decemberWatchIds.map((id, index) => [id, index]));
    const featured = [...additions, ...state.youtubeVideos.filter((item) => rank.has(item.id))];
    featured.sort((a, b) => rank.get(a.id) - rank.get(b.id));
    state.youtubeVideos = [...featured, ...state.youtubeVideos.filter((item) => !rank.has(item.id))];
    return state;
  }

  function reconcileLectureCategoryCorrection(state) {
    if (state.contentMigrationIds.includes(lectureCategoryCorrection.id)) return state;
    const published = sourceCollections.lectures.find((item) => item.id === lectureCategoryCorrection.lectureId);
    if (published?.topic !== lectureCategoryCorrection.topic || published?.category !== lectureCategoryCorrection.topic) return state;
    const item = state.lectures.find((entry) => entry.id === lectureCategoryCorrection.lectureId);
    // Correct only the old published classification. Never restore a removed
    // record or replace local field edits, including later saved topic choices.
    if (item && [lectureCategoryCorrection.previousTopic, lectureCategoryCorrection.topic].includes(item.topic)) {
      if (item.topic === lectureCategoryCorrection.previousTopic) item.topic = published.topic;
      if (item.category === lectureCategoryCorrection.previousCategory) item.category = published.category;
    }
    state.contentMigrationIds.push(lectureCategoryCorrection.id);
    return state;
  }

  const canvaWatchOrderId = '2026-10-26-canva-watch-first';
  const canvaWatchId = 'youtubeVideos_20261007_canva_korea';
  const earlierPublishedWatch = () => sourceCollections.youtubeVideos.filter((item) => !decemberWatchIds.includes(item.id));
  const canvaWatchFirst = () => earlierPublishedWatch()[0]?.id === canvaWatchId;
  function reconcileCanvaWatchOrder(state) {
    if (!canvaWatchFirst() || state.contentMigrationIds.includes(canvaWatchOrderId)) return state;
    const index = state.youtubeVideos.findIndex((item) => item.id === canvaWatchId);
    const firstOlder = state.youtubeVideos.findIndex((item) => !decemberWatchIds.includes(item.id));
    if (firstOlder >= 0 && index > firstOlder) state.youtubeVideos.splice(firstOlder, 0, ...state.youtubeVideos.splice(index, 1));
    state.contentMigrationIds.push(canvaWatchOrderId);
    return state;
  }

  const notebookWatchOrderId = '2026-11-05-watch-notebook-order';
  const notebookWatchIds = [
    'youtubeVideos_20261007_canva_korea',
    'youtubeVideos_20261103_gemini_notebook_live_4',
    'youtubeVideos_20261027_gemini_notebook_live_3',
    'youtubeVideos_20261020_gemini_notebook_live_2',
    'youtubeVideos_20261013_gemini_notebook_live_1',
  ];
  const notebookWatchOrderPublished = () => notebookWatchIds.every((id, index) => earlierPublishedWatch()[index]?.id === id);
  function reconcileNotebookWatchOrder(state) {
    if (!notebookWatchOrderPublished() || state.contentMigrationIds.includes(notebookWatchOrderId)) return state;
    // Reorder existing records only, preserving edits, visibility, deletions and
    // the relative order of every unrelated record. Later explicit saves win.
    const selected = notebookWatchIds.flatMap((id) => state.youtubeVideos.filter((item) => item.id === id));
    const december = state.youtubeVideos.filter((item) => decemberWatchIds.includes(item.id));
    state.youtubeVideos = [...december, ...selected, ...state.youtubeVideos.filter((item) => !decemberWatchIds.includes(item.id) && !notebookWatchIds.includes(item.id))];
    state.contentMigrationIds.push(notebookWatchOrderId);
    return state;
  }

  const liveFourThumbnailId = '2026-11-05-live-four-watch-thumbnail';
  const liveFourWatchId = 'youtubeVideos_20261103_gemini_notebook_live_4';
  const liveFourWatchImage = 'uploads/20261103-gemini-notebook-watch.jpg';
  const liveFourThumbnailPublished = () => {
    const images = normalizedImages(sourceCollections.youtubeVideos.find((item) => item.id === liveFourWatchId));
    return images.length === 1 && images[0] === liveFourWatchImage;
  };
  function reconcileLiveFourThumbnail(state) {
    if (!liveFourThumbnailPublished() || state.contentMigrationIds.includes(liveFourThumbnailId)) return state;
    state.youtubeVideos.forEach((item) => {
      const broadcastId = String(item.link || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|live\/|shorts\/))([\w-]{11})/)?.[1];
      const images = normalizedImages(item);
      if ((item.id === liveFourWatchId || broadcastId === 'z8dgqCXs6TY') && images.length === 1 && images[0] === 'uploads/20261103-gemini-notebook-cover.webp') {
        item.images = [liveFourWatchImage];
        item.image = liveFourWatchImage;
      }
    });
    // Correct only the old deck cover. Never recreate deleted entries or replace
    // custom media, and allow later explicit saves to select any image.
    state.contentMigrationIds.push(liveFourThumbnailId);
    return state;
  }

  const cnuImagesId = '2026-10-27-cnu-selected-images';
  const cnuSource = () => sourceCollections.lectures.find((item) => item.id === 'lectures_20261026_cnu_generative_ai');
  const cnuImagesPublished = () => normalizedImages(cnuSource()).length === 3
    && normalizedImages(cnuSource())[0] === 'uploads/20261026-cnu-ai-cover-no-url.webp';
  function reconcileCnuImages(state) {
    if (!cnuImagesPublished() || state.contentMigrationIds.includes(cnuImagesId)) return state;
    const item = state.lectures.find((entry) => entry.id === cnuSource().id);
    const images = normalizedImages(item);
    if (item && images.length === 1 && images[0] === 'uploads/20261026-cnu-ai-cover.webp') {
      item.images = normalizedImages(cnuSource());
      item.image = item.images[0];
    }
    state.contentMigrationIds.push(cnuImagesId);
    return state;
  }

  const galaxyMaterialsId = '2026-10-26-galaxy-title-image';
  const galaxyLectureId = 'lectures_20261021_galaxy_teacher_lab';
  const galaxyTitle = '삼성전자 갤럭시 티처랩 | 교사가 편해지는 갤럭시 수업 루틴';
  const galaxySource = () => sourceCollections.lectures.find((item) => item.id === galaxyLectureId);
  const galaxyPublished = () => galaxySource()?.title === galaxyTitle && normalizedImages(galaxySource()).length > 0;
  const galaxySelectedImagesId = '2026-10-26-galaxy-selected-images';
  const galaxySelectedImagesPublished = () => {
    const images = normalizedImages(galaxySource());
    return images.length === 3 && images[0] === 'uploads/20261021-galaxy-cover.webp' && images[1] === 'uploads/20261021-galaxy-watch.webp';
  };
  function reconcileGalaxySelectedImages(state) {
    if (!galaxySelectedImagesPublished() || state.contentMigrationIds.includes(galaxySelectedImagesId)) return state;
    const item = state.lectures.find((entry) => entry.id === galaxyLectureId);
    const images = normalizedImages(item);
    if (item && (!images.length || (images.length === 1 && images[0] === 'uploads/20261021-galaxy-participant-summary.webp'))) {
      item.images = normalizedImages(galaxySource());
      item.image = item.images[0];
    }
    // Correct the previous published image, including drafts that have already
    // applied its migration. Retain custom media, visibility and deletions.
    state.contentMigrationIds.push(galaxySelectedImagesId);
    return state;
  }
  function reconcileGalaxyMaterials(state) {
    if (!galaxyPublished() || state.contentMigrationIds.includes(galaxyMaterialsId)) return state;
    const item = state.lectures.find((entry) => entry.id === galaxyLectureId);
    if (item) {
      if (item.title === '교사가 편해지는 갤럭시 수업 루틴') item.title = galaxyTitle;
      if (!normalizedImages(item).length) {
        item.images = normalizedImages(galaxySource());
        item.image = item.images[0];
      }
    }
    // Preserve custom titles, images, visibility and intentional deletions.
    state.contentMigrationIds.push(galaxyMaterialsId);
    return state;
  }

  function reconcileAssessmentLectureTopic(state) {
    const id = '2026-10-assessment-lecture-topic';
    const lectureId = 'l_mqcu97usa7rhx';
    const topic = '교사 업무·학급경영';
    if (state.contentMigrationIds.includes(id)) return state;
    const published = sourceCollections.lectures.find((item) => item.id === lectureId);
    if (published?.topic !== topic) return state;
    const item = state.lectures.find((entry) => entry.id === lectureId);
    // Update only this old topic; retain local edits and intentional deletions.
    if (item?.topic === '학부모·학생 강의') item.topic = topic;
    state.contentMigrationIds.push(id);
    return state;
  }

  function reconcileChungnamLectureYear(state, allowCorrection = true) {
    const id = '2026-10-chungnam-student-lecture-year';
    const lectureId = 'l_mls35x2biau7q';
    if (state.contentMigrationIds.includes(id)) return state;
    const published = sourceCollections.lectures.find((item) => item.id === lectureId);
    if (published?.year !== '2025') return state;
    const item = state.lectures.find((entry) => entry.id === lectureId);
    // Correct only this old year; retain every other draft field and deletion.
    // Source-shaped post-publish payloads are authoritative, including later edits.
    if (allowCorrection && item?.year === '2026') item.year = '2025';
    state.contentMigrationIds.push(id);
    return state;
  }

  function reconcileLectureCountCorrection(state) {
    const id = '2026-10-hero-lecture-count';
    if (state.contentMigrationIds.includes(id) || sourcePersonal.lectureCount !== '100+') return state;
    if (state.personal.lectureCount === '150+') state.personal.lectureCount = '100+';
    state.contentMigrationIds.push(id);
    return state;
  }

  function defaultState() {
    const contact = sourcePersonal.contact || {};
    const personal = {
      name: text(sourcePersonal.name, 100) || '이민재',
      nameEn: text(sourcePersonal.nameEn, 100) || 'Minjae Lee',
      statement: '기술을 고르는 기준은\n언제나 교실입니다.',
      photo: asset(sourcePersonal.draftPhoto) || 'assets/profile-2026.png',
      lectureCount: text(sourcePersonal.lectureCount, 20) || '100+',
      email: text(contact.email, 320),
      instagram: url(contact.instagram),
    };
    const state = { version: 1, photoDirty: false, personal, sourceLectureIds: sourceCollections.lectures.map((item) => item.id), sourceYoutubeIds: sourceCollections.youtubeVideos.map((item) => item.id), contentMigrationIds: [] };
    collectionKeys.forEach((section) => {
      const source = clone(sourceCollections[section]);
      const ordered = section === 'publications'
        ? promoteNewBook(orderLegacyBooks(orderDefaultBooks(source)))
        : source;
      state[section] = ordered.map((item, index) => normalizeItem(section, item, index)).filter(Boolean);
    });
    reconcileNewBook(state);
    reconcileCnuImages(state);
    reconcileNotebookWatchOrder(state);
    reconcileLiveFourThumbnail(state);
    return reconcileGalaxySelectedImages(reconcileGalaxyMaterials(reconcileCanvaWatchOrder(reconcileOctoberMaterials(reconcileChungnamLectureYear(reconcileNotebookLiveTwo(reconcileAssessmentLectureTopic(reconcileLectureCountCorrection(reconcileLectureCategoryCorrection(reconcileMediaCorrection(state))))))))));
  }

  function normalize(candidate) {
    const fallback = defaultState();
    if (!candidate || typeof candidate !== 'object') return fallback;
    const candidatePersonal = candidate.personal && typeof candidate.personal === 'object' ? candidate.personal : {};
    const publishedPhoto = !Object.hasOwn(candidate, 'version') ? asset(candidatePersonal.draftPhoto) : '';
    const photoDirty = candidate.photoDirty === true && !publishedPhoto;
    const personal = {
      name: text(candidatePersonal.name, 100) || fallback.personal.name,
      nameEn: text(candidatePersonal.nameEn, 100) || fallback.personal.nameEn,
      statement: text(candidatePersonal.statement, 500) || fallback.personal.statement,
      photo: publishedPhoto || (photoDirty ? asset(candidatePersonal.photo) : '') || fallback.personal.photo,
      lectureCount: text(candidatePersonal.lectureCount, 20) || fallback.personal.lectureCount,
      email: text(candidatePersonal.email, 320) || fallback.personal.email,
      instagram: url(candidatePersonal.instagram) || fallback.personal.instagram,
    };
    const state = { version: 1, photoDirty, personal, sourceLectureIds: sourceCollections.lectures.map((item) => item.id), sourceYoutubeIds: sourceCollections.youtubeVideos.map((item) => item.id), contentMigrationIds: Array.isArray(candidate.contentMigrationIds) ? candidate.contentMigrationIds.filter((id) => typeof id === 'string') : [] };
    collectionKeys.forEach((section) => {
      const source = Array.isArray(candidate[section]) ? candidate[section] : fallback[section];
      state[section] = source.map((item, index) => normalizeItem(section, item, index)).filter(Boolean);
    });
    return reconcileOctoberMaterials(reconcileChungnamLectureYear(reconcileNotebookLiveTwo(reconcileAssessmentLectureTopic(reconcileLectureCountCorrection(reconcileLectureCategoryCorrection(reconcileMediaCorrection(state)))), Object.hasOwn(candidate, 'version')), Object.hasOwn(candidate, 'version')), Object.hasOwn(candidate, 'version'));
  }

  function merge(base, candidate) {
    const state = normalize(candidate);
    const merged = clone(base || {});
    merged.personal = {
      ...(merged.personal || {}),
      name: state.personal.name,
      nameEn: state.personal.nameEn,
      statement: state.personal.statement,
      lectureCount: state.personal.lectureCount,
      contact: {
        ...(merged.personal?.contact || {}),
        email: state.personal.email,
        instagram: state.personal.instagram,
      },
    };
    if (state.photoDirty) merged.personal.draftPhoto = state.personal.photo;
    collectionKeys.forEach((section) => {
      merged[section] = clone(state[section]);
    });
    return merged;
  }

  function apply(state) {
    const currentPhoto = profileData.personal?.draftPhoto;
    profileData.personal = {
      ...(profileData.personal || {}),
      name: state.personal.name,
      nameEn: state.personal.nameEn,
      statement: state.personal.statement,
      draftPhoto: state.photoDirty ? state.personal.photo : currentPhoto,
      lectureCount: state.personal.lectureCount,
      contact: {
        ...(profileData.personal?.contact || {}),
        email: state.personal.email,
        instagram: state.personal.instagram,
      },
    };
    collectionKeys.forEach((section) => {
      profileData[section] = clone(state[section]);
    });
    return state;
  }

  const priorArchiveLabels = {
    "lectures_20261118_west_district6_teachers": {
      "title": "대전 서부 6지구 자율장학",
      "org": "대전 서부 6지구 · 2026.11.18"
    },
    "lectures_20261117_chungbuk_master_teachers": {
      "title": "충북 수석교사 메타교육 연구회",
      "org": "충북 수석교사 메타교육 연구회 · 2026.11.17"
    },
    "lectures_20261130_daedeok_ai_focused_school": {
      "title": "대덕초 AI 중점학교 교원연수",
      "org": "대덕초등학교 · 2026.11.30"
    },
    "lectures_20261201_west_dcc_digital_education": {
      "title": "2026년 대전 서부 디지털 교육혁신 연수",
      "org": "대전서부교육지원청 · 대전컨벤션센터(DCC) · 2026.12.01"
    },
    "lectures_20261207_hosudon_notebook": {
      "title": "NotebookLM을 활용한 수업자료 분석 및 학습자료 제작",
      "org": "호수돈여자중학교 · 2026.12.07 · 강의 자료",
      "images": [
        "uploads/20261207-hosudon-notebook-1.webp",
        "uploads/20261207-hosudon-notebook-2.webp",
        "uploads/20261207-hosudon-notebook-3.webp"
      ]
    }
  };
  function reconcileArchiveTitles(state) {
    for (const item of state.lectures) {
      if (!Object.hasOwn(priorArchiveLabels, item.id)) continue;
      const previous = priorArchiveLabels[item.id];
      const published = sourceCollections.lectures.find((entry) => entry.id === item.id);
      if (!published || published.title === previous.title) continue;
      if (item.title === previous.title) item.title = published.title;
      if (item.org === previous.org) item.org = published.org;
      // Retire the exact superseded gallery, preserving custom images and deletions.
      if (previous.images && JSON.stringify(normalizedImages(item)) === JSON.stringify(previous.images)) {
        item.images = normalizedImages(published);
        item.image = item.images[0] || '';
      }
    }
    return state;
  }

  function load() {
    let stored = '';
    try {
      stored = localStorage.getItem(key) || '';
    } catch (error) {
      if (error?.name !== 'SecurityError') console.warn('통합 콘텐츠 초안을 읽지 못했습니다.', error);
      return defaultState();
    }
    if (!stored) return defaultState();
    try {
      const candidate = JSON.parse(stored);
      const value = normalize(candidate);
      const draftIds = new Set(value.lectures.map((item) => item.id));
      // Legacy drafts predate baseline tracking. Preserve their edits and add
      // published records they have never seen, without changing stored bytes.
      const baselineIds = new Set(Array.isArray(candidate?.sourceLectureIds)
        ? candidate.sourceLectureIds : draftIds);
      const additions = sourceCollections.lectures
        .filter((item) => !baselineIds.has(item.id) && !draftIds.has(item.id))
        .map((item, index) => normalizeItem('lectures', item, index)).filter(Boolean);
      value.lectures = [...additions, ...value.lectures];
      // Old source-shaped drafts could record the October migration without
      // adding its videos. Repair that read path using the original baseline,
      // not the migration marker. Saving records the current baseline so later
      // intentional deletions remain authoritative. Never rewrite stored bytes.
      const seenWatchIds = new Set(Array.isArray(candidate?.sourceYoutubeIds)
        ? candidate.sourceYoutubeIds : (Array.isArray(candidate?.youtubeVideos) ? candidate.youtubeVideos : []).map((item) => item?.id));
      reconcileOctoberMaterials(value, true, seenWatchIds);
      reconcileCanvaWatchOrder(value);
      reconcileNovemberLive(value, seenWatchIds);
      reconcileNotebookWatchOrder(value);
      reconcileLiveFourThumbnail(value);
      reconcileDecemberWatch(value, seenWatchIds);
      reconcileGalaxyMaterials(value);
      reconcileGalaxySelectedImages(value);
      reconcileCnuImages(value);
      reconcileNewBook(value);
      return reconcileArchiveTitles(value);
    } catch (error) {
      console.warn('손상된 통합 콘텐츠 초안을 기본값으로 복구했습니다.', error);
      return defaultState();
    }
  }

  function save(candidate) {
    const value = normalize(candidate);
    if (sourceCollections.publications.some((book) => book.id === newBookId) && !value.contentMigrationIds.includes(newBookMigration)) value.contentMigrationIds.push(newBookMigration);
    // A subsequent explicit reorder must remain chosen after publish/reload.
    if (liveFourThumbnailPublished() && !value.contentMigrationIds.includes(liveFourThumbnailId)) value.contentMigrationIds.push(liveFourThumbnailId);
    if (notebookWatchOrderPublished() && !value.contentMigrationIds.includes(notebookWatchOrderId)) value.contentMigrationIds.push(notebookWatchOrderId);
    if (canvaWatchFirst() && !value.contentMigrationIds.includes(canvaWatchOrderId)) value.contentMigrationIds.push(canvaWatchOrderId);
    if (galaxyPublished() && !value.contentMigrationIds.includes(galaxyMaterialsId)) value.contentMigrationIds.push(galaxyMaterialsId);
    if (galaxySelectedImagesPublished() && !value.contentMigrationIds.includes(galaxySelectedImagesId)) value.contentMigrationIds.push(galaxySelectedImagesId);
    if (cnuImagesPublished() && !value.contentMigrationIds.includes(cnuImagesId)) value.contentMigrationIds.push(cnuImagesId);
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      if (error?.name !== 'SecurityError') console.warn('통합 콘텐츠 초안을 저장하지 못했습니다.', error);
      return null;
    }
    apply(value);
    window.dispatchEvent(new CustomEvent('profileDraft:content', { detail: clone(value) }));
    window.dispatchEvent(new CustomEvent('profileDraft:changed', { detail: { source: 'content' } }));
    return value;
  }

  function reset() {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      if (error?.name !== 'SecurityError') console.warn('통합 콘텐츠 초안을 초기화하지 못했습니다.', error);
      return null;
    }
    const value = defaultState();
    apply(value);
    window.dispatchEvent(new CustomEvent('profileDraft:content', { detail: clone(value) }));
    window.dispatchEvent(new CustomEvent('profileDraft:changed', { detail: { source: 'content' } }));
    return value;
  }

  const initial = apply(load());
  window.ProfileContentStore = Object.freeze({
    key,
    collectionKeys,
    lectureTopics,
    inferLectureTopic,
    insert,
    load,
    save,
    reset,
    normalize,
    merge,
    source,
    state: initial,
  });
})();
