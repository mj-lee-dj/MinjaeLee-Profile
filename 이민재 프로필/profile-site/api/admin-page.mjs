import { randomBytes } from 'node:crypto';
import core from './_core.js';

const ADMIN_HTML = "<!doctype html>\n<html lang=\"ko\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>프로필 콘텐츠 관리</title>\n  <link rel=\"icon\" href=\"data:,\">\n  <link rel=\"stylesheet\" href=\"editorial.css\">\n  <link rel=\"stylesheet\" href=\"editorial-mobile.css\">\n  <link rel=\"stylesheet\" href=\"admin-proof-draft.css\">\n  <link rel=\"stylesheet\" href=\"admin-proof-local.css\">\n  <link rel=\"stylesheet\" href=\"admin-proof-a11y.css\">\n  <link rel=\"stylesheet\" href=\"admin-profile-v3.css\">\n  <link rel=\"stylesheet\" href=\"admin-content-v12.css\">\n  <link rel=\"stylesheet\" href=\"admin-content-v13.css\">\n</head>\n<body class=\"proof-admin\">\n  <header class=\"proof-admin__header\">\n    <div>\n      <p class=\"eyebrow\">Content desk / Draft & publish</p>\n      <h1>프로필 콘텐츠 관리</h1>\n    </div>\n    <div class=\"admin-header__actions\">\n      <a class=\"text-link\" href=\"index.html\" target=\"_blank\" rel=\"noopener\">운영 사이트 보기 <span class=\"text-link__arrow\" aria-hidden=\"true\">↗</span></a>\n      <button class=\"proof-admin__button\" id=\"resetContent\" type=\"button\">통합 초안 초기화</button>\n    </div>\n  </header>\n  <p class=\"local-draft-banner\"><strong>SAFE DRAFT</strong> 항목 저장은 브라우저 초안에 반영됩니다. 운영 반영은 아래 전역 버튼을 눌렀을 때만 시작합니다.</p>\n\n  <main class=\"proof-admin__main\">\n    <section class=\"publish-console\" id=\"publishConsole\" data-state=\"idle\" aria-labelledby=\"publishTitle\">\n      <div class=\"publish-console__copy\">\n        <p class=\"eyebrow\">One explicit production action</p>\n        <h2 id=\"publishTitle\">저장하고 운영 사이트에 반영</h2>\n        <p id=\"publishStatus\" role=\"status\">현재는 로컬 초안입니다. 운영 배포는 실행되지 않습니다.</p>\n      </div>\n      <button class=\"proof-admin__button publish-console__button\" id=\"publishProfile\" type=\"button\">운영 사이트 저장 및 배포</button>\n    </section>\n    <section class=\"content-summary\" id=\"contentSummary\" aria-label=\"콘텐츠 현황\"></section>\n    <nav class=\"admin-section-nav\" id=\"collectionNav\" aria-label=\"관리 섹션 바로가기\"></nav>\n\n    <section class=\"profile-settings\" id=\"profileSettings\" aria-labelledby=\"profileSettingsTitle\">\n      <div class=\"collection-admin__head\">\n        <div>\n          <p class=\"eyebrow\">Identity & conversion</p>\n          <h2 id=\"profileSettingsTitle\">핵심 프로필</h2>\n          <p>첫 화면의 이름·선언문·프로필 사진과 Instagram·이메일을 관리합니다.</p>\n        </div>\n      </div>\n      <form class=\"profile-settings__form\" id=\"profileSettingsForm\">\n        <label>한글 이름<input name=\"name\" type=\"text\" required></label>\n        <label>영문 이름<input name=\"nameEn\" type=\"text\" required></label>\n        <label class=\"profile-settings__wide\">첫 화면 선언문<textarea name=\"statement\" rows=\"3\" required></textarea><small>원하는 위치에서 Enter를 누르면 공개면에도 줄바꿈됩니다.</small></label>\n        <div class=\"profile-photo-field profile-settings__wide\" data-image-paste-field data-profile-image-field data-maximum-images=\"1\" data-preview-variant=\"profile\" data-restore-on-remove=\"true\">\n          <span class=\"profile-photo-field__label\" id=\"profilePhotoLabel\">프로필 사진</span>\n          <div class=\"image-paste\" tabindex=\"0\" role=\"group\" aria-labelledby=\"profilePhotoLabel\">\n            <div class=\"image-paste__copy\"><strong>사진 파일 업로드</strong><span>PNG, JPEG, WebP, GIF · 최대 1600px</span></div>\n            <label class=\"image-paste__file\">파일 선택<input id=\"profilePhotoFile\" type=\"file\" accept=\"image/png,image/jpeg,image/webp,image/gif\"></label>\n            <p class=\"image-paste__status\" data-image-status role=\"status\">현재 사진을 유지하거나 새 파일을 선택하세요.</p>\n            <div class=\"image-paste__previews\" data-image-preview></div>\n          </div>\n          <input name=\"photo\" type=\"hidden\" data-image-paste-input>\n          <small>선택한 사진은 최적화되며 운영 저장 시 자동 업로드됩니다.</small>\n        </div>\n        <label>강의·연수 누적 수치<input name=\"lectureCount\" type=\"text\" required placeholder=\"150+\"></label>\n        <label>이메일<input name=\"email\" type=\"email\" required></label>\n        <label>Instagram 링크<input name=\"instagram\" type=\"url\" required></label>\n        <div class=\"profile-settings__actions\"><button class=\"proof-admin__button proof-admin__button--primary\" type=\"submit\">핵심 프로필 저장</button></div>\n      </form>\n      <p class=\"collection-admin__notice\" id=\"contentGlobalNotice\" role=\"status\">운영 사이트에는 아직 배포되지 않습니다.</p>\n    </section>\n\n    <div class=\"proof-admin__proof-grid\" id=\"proof\">\n      <aside class=\"guidance-panel proof-admin__guide\">\n        <h2 class=\"guidance-panel__title\">사이트의 첫인상을 증명하는 이력을 고르세요.</h2>\n        <p class=\"guidance-panel__body\">직함이나 기관 이름만 읽어도 전문성이 전달되는 기록이 좋습니다. 단순 참여 이력보다 현재 역할, 국제 인증, 국가 단위 수상, 전문 단체 활동을 우선하세요.</p>\n        <ol class=\"guidance-panel__list\">\n          <li>리더·위원·공식 직책</li><li>국제·공인 자격</li><li>정부·공공기관 수상</li><li>전문 단체 핵심 활동</li><li>마스터 교원·연구 교원</li><li>대표 프로젝트·파트너십</li>\n        </ol>\n        <p class=\"guidance-panel__body\">공개 PROOF에는 앞의 <strong>10개</strong>까지 표시됩니다. 중요 순서대로 정리하세요.</p>\n        <p class=\"guidance-panel__status\"><strong id=\"adminProofCount\">0</strong><span>/ 10 등록</span></p>\n      </aside>\n      <section class=\"proof-admin__workspace\" aria-labelledby=\"proofListTitle\">\n        <div class=\"proof-admin__section-head\">\n          <div><p class=\"eyebrow\">Proof ledger</p><h2 id=\"proofListTitle\">등록된 핵심 정보</h2></div>\n          <button class=\"proof-admin__button proof-admin__button--primary\" id=\"addProof\" type=\"button\">새 이력 추가</button>\n        </div>\n        <ol class=\"proof-admin__list\" id=\"adminProofList\"></ol>\n        <p class=\"proof-admin__notice\" id=\"adminNotice\" role=\"status\"></p>\n      </section>\n    </div>\n\n    <div class=\"content-admin\" id=\"contentCollections\"></div>\n\n    <section class=\"lecture-admin\" id=\"lectureCuration\" aria-labelledby=\"lectureAdminTitle\">\n      <div class=\"lecture-admin__head\">\n        <div>\n          <p class=\"eyebrow\">Lecture curation / local only</p>\n          <h2 id=\"lectureAdminTitle\">강의 대표 노출 관리</h2>\n          <p>위의 강의 이력에서 항목을 추가·수정한 뒤, 첫 강의 탭에 표시할 다섯 건과 순서를 여기에서 정합니다.</p>\n        </div>\n        <button class=\"proof-admin__button proof-admin__button--primary\" id=\"saveLectureCuration\" type=\"button\" disabled>강의 설정 저장</button>\n      </div>\n      <div class=\"lecture-admin__layout\">\n        <section class=\"lecture-admin__selected\" aria-labelledby=\"selectedLectureTitle\">\n          <div class=\"lecture-admin__subhead\">\n            <div><p class=\"eyebrow\">Drag to reorder</p><h3 id=\"selectedLectureTitle\">TITLE</h3></div>\n            <strong id=\"adminLectureCount\">5 / 5</strong>\n          </div>\n          <label class=\"lecture-admin__label\">첫 강의 탭 이름<input id=\"lectureHighlightLabel\" type=\"text\" value=\"TITLE\" maxlength=\"24\" required></label>\n          <p class=\"lecture-admin__guide\">마우스로 행을 끌거나 이동 버튼을 눌러 대표 다섯 건의 순서를 바꾸세요.</p>\n          <ol class=\"lecture-admin__highlights\" id=\"adminLectureHighlights\"></ol>\n        </section>\n        <section class=\"lecture-admin__catalog\" aria-labelledby=\"lectureCatalogTitle\">\n          <div class=\"lecture-admin__subhead\">\n            <div><p class=\"eyebrow\">Independent visibility controls</p><h3 id=\"lectureCatalogTitle\">전체 강의 기록</h3></div>\n          </div>\n          <label class=\"lecture-admin__search\">강의 검색<input id=\"lectureSearch\" type=\"search\" placeholder=\"제목, 기관, 연도, 주제 검색\"></label>\n          <ul class=\"lecture-admin__list\" id=\"adminLectureList\"></ul>\n        </section>\n      </div>\n      <p class=\"lecture-admin__notice\" id=\"adminLectureNotice\" role=\"status\">변경 사항은 운영 사이트에 배포되지 않습니다.</p>\n    </section>\n  </main>\n\n  <dialog class=\"proof-admin__dialog\" id=\"proofDialog\">\n    <form method=\"dialog\" id=\"proofForm\">\n      <div class=\"proof-admin__dialog-head\"><h2 id=\"dialogTitle\">핵심 정보 추가</h2><button class=\"proof-admin__icon-button\" value=\"cancel\" aria-label=\"닫기\" type=\"submit\" formnovalidate>×</button></div>\n      <input id=\"proofId\" type=\"hidden\">\n      <label>핵심 이력 제목 <textarea id=\"proofTitle\" required rows=\"3\"></textarea></label>\n      <label>관련 링크 <input id=\"proofLink\" type=\"url\" placeholder=\"https://\"></label>\n      <label class=\"proof-admin__check\"><input id=\"proofVisible\" type=\"checkbox\" checked> 사이트에 공개</label>\n      <div class=\"proof-admin__dialog-actions\">\n        <button class=\"proof-admin__button\" value=\"cancel\" type=\"submit\" formnovalidate>취소</button>\n        <button class=\"proof-admin__button proof-admin__button--primary\" id=\"saveProof\" value=\"default\" type=\"submit\">로컬 초안 저장</button>\n      </div>\n    </form>\n  </dialog>\n\n  <dialog class=\"content-editor\" id=\"contentEditor\">\n    <form id=\"contentForm\">\n      <div class=\"proof-admin__dialog-head\"><h2 id=\"contentDialogTitle\">콘텐츠 편집</h2><button class=\"proof-admin__icon-button\" value=\"cancel\" aria-label=\"닫기\" type=\"submit\" formnovalidate>×</button></div>\n      <input id=\"contentSection\" type=\"hidden\">\n      <input id=\"contentId\" type=\"hidden\">\n      <div class=\"content-editor__fields\" id=\"contentFields\"></div>\n      <label class=\"proof-admin__check\"><input id=\"contentVisible\" type=\"checkbox\" name=\"visible\" checked> 사이트에 공개</label>\n      <div class=\"proof-admin__dialog-actions\">\n        <button class=\"proof-admin__button\" value=\"cancel\" type=\"submit\" formnovalidate>취소</button>\n        <button class=\"proof-admin__button proof-admin__button--primary\" value=\"default\" type=\"submit\">항목 저장</button>\n      </div>\n    </form>\n  </dialog>\n\n  <dialog class=\"publish-login\" id=\"publishLoginDialog\">\n    <form id=\"publishLoginForm\">\n      <div class=\"proof-admin__dialog-head\"><h2>운영 관리자 로그인</h2><button class=\"proof-admin__icon-button\" value=\"cancel\" aria-label=\"닫기\" type=\"submit\" formnovalidate>×</button></div>\n      <p>비밀번호는 서버 인증에만 사용되며 브라우저 저장소에 남기지 않습니다.</p>\n      <label>관리자 비밀번호<input name=\"password\" type=\"password\" autocomplete=\"current-password\" required></label>\n      <p class=\"publish-login__notice\" id=\"publishLoginNotice\" role=\"status\"></p>\n      <div class=\"proof-admin__dialog-actions\">\n        <button class=\"proof-admin__button\" value=\"cancel\" type=\"submit\" formnovalidate>취소</button>\n        <button class=\"proof-admin__button proof-admin__button--primary\" value=\"login\" type=\"submit\">로그인하고 계속</button>\n      </div>\n    </form>\n  </dialog>\n\n  <script src=\"data_v3.js?v=20261217-lecture-titles\"></script>\n  <script src=\"draft-storage-guard.js\"></script>\n  <script src=\"draft-data.js\"></script>\n  <script src=\"draft-content-store.js?v=20261217-lecture-titles\"></script>\n  <script src=\"draft-lecture-store.js?v=20261026-galaxy-selected\"></script>\n  <script src=\"admin-proof-local.js\"></script>\n  <script src=\"admin-content-schema.js\"></script>\n  <script src=\"admin-content-local.js\"></script>\n  <script src=\"admin-image-paste.js\"></script>\n  <script src=\"admin-lecture-local.js\"></script>\n  <script src=\"admin-publish.js\"></script>\n</body>\n</html>\n";
const { verifySession } = core;

const securityHeaders = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Content-Type': 'text/html; charset=utf-8',
};

function loginHtml(nonce) {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>관리자 로그인</title>
  <meta name="robots" content="noindex, nofollow, noarchive">
  <style>
    body{font:16px/1.5 system-ui,sans-serif;min-height:100vh;display:grid;place-items:center;margin:0;background:#f5f6f7;color:#161616}
    main{box-sizing:border-box;width:min(100% - 32px,400px);padding:32px;background:white;border:1px solid #ddd;border-radius:16px}
    h1{font-size:24px;margin:0 0 20px}
    label{display:block;margin-bottom:8px}
    input,button{box-sizing:border-box;width:100%;font:inherit;padding:12px;border-radius:8px}
    input{border:1px solid #888}button{margin-top:16px;border:0;background:#111;color:white;cursor:pointer}
    button:disabled{opacity:.6}p{min-height:1.5em;color:#b42318}
  </style>
</head>
<body>
  <main>
    <h1>관리자 로그인</h1>
    <form id="login">
      <label for="password">비밀번호</label>
      <input id="password" type="password" autocomplete="current-password" required>
      <button type="submit">로그인</button>
      <p id="error" role="alert" aria-live="polite"></p>
    </form>
  </main>
  <script nonce="${nonce}">
    document.getElementById('login').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector('button');
      const error = document.getElementById('error');
      button.disabled = true;
      error.textContent = '';
      try {
        const response = await fetch('/api/admin?action=login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ password: document.getElementById('password').value }),
        });
        if (!response.ok) throw new Error('로그인에 실패했습니다. 비밀번호를 확인하세요.');
        location.replace('/admin');
      } catch (failure) {
        error.textContent = failure.message;
        button.disabled = false;
      }
    });
  </script>
</body>
</html>`;
}

export default {
  async fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('', { status: 405, headers: { ...securityHeaders, Allow: 'GET, HEAD' } });
    }
    if (!process.env.ADMIN_PASSWORD || !process.env.ADMIN_SESSION_SECRET || !process.env.GITHUB_ADMIN_TOKEN) {
      return new Response('관리자 설정을 확인하세요.', { status: 503, headers: securityHeaders });
    }
    let session = null;
    try {
      session = verifySession({ headers: { cookie: request.headers.get('cookie') || '' } }, process.env.ADMIN_SESSION_SECRET);
    } catch {
      session = null;
    }
    if (session) {
      return new Response(request.method === 'HEAD' ? null : ADMIN_HTML, { status: 200, headers: { ...securityHeaders, 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' https: http: data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-src 'none'; frame-ancestors 'none'" } });
    }
    const nonce = randomBytes(16).toString('base64');
    const headers = { ...securityHeaders, 'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` };
    return new Response(request.method === 'HEAD' ? null : loginHtml(nonce), { status: 401, headers });
  },
};
