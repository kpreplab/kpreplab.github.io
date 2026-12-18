/* =====================================================================
   귀화시험 종합평가 연습 앱  (순수 정적 PWA · 한국어/중국어 지원)
   - 공개 화면: question-catalog.json 으로 영역과 문항 수만 표시
   - 회원 콘텐츠: Supabase Auth + members RLS + questions RLS 로 읽기
   - 언어: 한국어(ko) / 중국어(zh). zh 모드에서는 한국어 + 중국어를 함께 표시
   ===================================================================== */

'use strict';

/* ---------- 저장소 키 ---------- */
const K = {
  bank: 'nq_bank', meta: 'nq_meta', wrong: 'nq_wrong',
  stats: 'nq_stats', history: 'nq_history', drafts: 'nq_drafts', lang: 'nq_lang',
  mockSave: 'nq_mocksave', practiceSave: 'nq_practicesave', exam: 'nq_exam',
  examdate: 'nq_examdate', catalog: 'nq_catalog', diff: 'nq_diff', trial: 'nq_trial',
  recent: 'nq_recent', seen: 'nq_seen',
  tts: 'nq_tts',   // 소리 설정(속도·음성). 시험 트랙과 무관하므로 ekey 를 붙이지 않는다
};

/* ---------- 공개 폴백(민감한 문제 본문은 넣지 않는다) ---------- */
const FALLBACK = {
  version: 'catalog-fallback',
  questions: [],
};

/* ---------- 다국어 사전 ---------- */
let LANG = 'ko';
/* 언어별 카테고리명(ko=원문, 나머지는 주석 언어). vi/th는 빌드 외부 데이터로 주입 */
const CAT_TR = {
  zh: {
    '한국어': '韩国语', '사회': '社会', '문화': '文化', '정치': '政治', '경제': '经济', '교육': '教育', '법': '法律', '역사': '历史', '지리': '地理', '작문': '写作', '구술': '口试',
    '어휘': '词汇', '문법': '语法', '읽기·이해': '阅读理解', '대화': '对话', '한국문화': '韩国文化', '한국사회': '韩国社会',
  },
  vi: {}, th: {},
};
/* EXAMS·PRE_LEVELS의 {ko,zh} 객체에 vi/th가 없을 때 쓰는 한국어→번역 보조사전 */
const T2 = { vi: {}, th: {} };
/* 상단바 언어 버튼에 표시할 현재 언어 표식, 글자수 단위 */
const LANG_LABEL = { ko: '🇰🇷', zh: '🇨🇳', vi: '🇻🇳', th: '🇹🇭' };
const CHAR_UNIT = { ko: '자', zh: '字', vi: ' ký tự', th: ' ตัวอักษร' };
const I18N = {
  ko: {
    'app.title': '귀화시험 연습', 'app.sync': '동기화', 'lang.select': 'Select Language',
    'home.mock.t': '모의고사 보기', 'home.mock.s': '실제 시험처럼 풀기',
    'home.practice.t': '영역별 연습', 'home.practice.s': '9개 영역별로 풀기',
    'home.writing.t': '작문·구술 연습', 'home.writing.s': '주제별 말하기·쓰기',
    'home.typing.t': '타자 연습', 'home.typing.s': '작문 모범답안 따라 치기',
    'home.wrong.t': '오답 노트', 'home.stats.t': '학습 통계', 'home.stats.s': '정답률·기록 보기',
    'practice.title': '영역별 연습', 'practice.desc': '한 문제씩 풀고 바로 정답·해설을 확인합니다.', 'practice.all': '전체 무작위',
    'exam.org': '사회통합프로그램 (KIIP)', 'exam.title': '귀화용 종합평가', 'exam.subtitle': '필기시험 모의고사',
    'exam.name': '성 명', 'exam.namePh': '이름 입력', 'exam.no': '수험번호', 'exam.noticeTitle': '유의사항',
    'exam.n1': '귀화용 종합평가는 <b>객관식 36문항(65점) + 작문형(10점) + 구술(25점) = 100점</b>, <b>60점 이상이면 합격</b>입니다.',
    'exam.n2': '이 모의고사는 <b>필기(객관식+작문)를 60분 안에</b> 풀고, 이어서 <b>구술 문항</b>까지 연습합니다.',
    'exam.n3': '객관식은 ①②③④ 중 하나를 고르고, 작문은 <b>200자 이내</b>로 작성합니다.',
    'exam.n4': '객관식과 작문은 자동으로 채점됩니다. 구술만 모범답안을 보고 직접 점수를 매깁니다.',
    'exam.n5': '실제 시험의 구술은 별도 10분 세션입니다. 사회통합프로그램 5단계 수료 + 합격 시 <b>귀화 면접심사 면제</b>가 가능합니다.',
    'common.cancel': '취소', 'common.home': '홈으로', 'exam.start': '시험 시작',
    'quiz.prev': '← 이전', 'quiz.next': '다음 →', 'quiz.result': '결과 보기', 'quiz.submit': '제출하고 채점',
    'writing.title': '작문·구술 연습', 'seg.writing': '작문', 'seg.oral': '구술',
    'result.title': '채점 결과', 'result.unit': '점', 'result.reviewHead': '문제 다시보기', 'result.retryWrong': '틀린 문제만 다시 풀기', 'result.retrySame': '같은 문제로 다시 풀기',
    'wrong.title': '오답 노트', 'wrong.desc': '틀렸던 문제가 모입니다. 맞히면 목록에서 사라집니다.', 'wrong.start': '오답 문제 풀기', 'wrong.clear': '오답노트 비우기',
    'stats.title': '학습 통계', 'stats.recentHead': '최근 모의고사 기록', 'stats.reset': '통계 초기화', 'writeCount.suffix': ' / 200자',
    'sync.ready': '준비 완료 · 총 {0}문항 (객관식 {1})', 'sync.never': '동기화를 누르면 최신 문제를 받아옵니다.',
    'sync.offline': '오프라인 · 마지막 동기화한 {0}문항으로 진행', 'sync.first': '아직 문제를 받지 못했습니다. 인터넷 연결 후 동기화를 눌러주세요.',
    'sync.synced': '최신 문제로 동기화됨 · 총 {0}문항',
    'toast.syncing': '최신 문제를 받는 중…', 'toast.syncDone': '동기화 완료! 총 {0}문항', 'toast.offline': '인터넷 연결을 확인하세요. 저장된 문제로 계속할 수 있어요.', 'toast.syncFail': '문제를 받지 못했습니다.',
    'bankInfo': '문제집 버전: {0} · 객관식 {1}문항 · 마지막 동기화: {2}', 'noSync': '없음',
    'credit.html': '<span class="cred-mission">사회통합프로그램 종합평가·사전평가 연습</span><span class="cred-links">법무부·한국이민재단의 공식 시험이 아니며, 개인이 만든 연습용 자료입니다.</span>',
    'wrongCount': '틀린 문제 {0}개', 'cat.count': '{0}문항',
    'banner.mc': '【객관식】  {0} / {1}', 'banner.writing': '【작문형】  {0} / {1}  ·  200자 이내', 'banner.oral': '【구술】  {0} / {1}  ·  소리 내어 말하기',
    'fb.correct': '정답입니다! ✅', 'fb.wrong': '오답입니다 ❌  정답: {0}',
    'write.phWrite': '여기에 답안을 작성하세요 (200자 이내)', 'write.phOral': '소리 내어 답해 보세요. (핵심을 메모해 두어도 됩니다 · 선택)',
    'result.frac': '객관식 {0}문항 중 {1}문항 정답', 'result.fracMore': ' · 작문·구술은 아래에서 직접 확인',
    'sg.head': '직접 채점하기', 'sg.note': '이번 회차의 작문 가운데 자동으로 채점하지 못한 문항이 있습니다. 그 문항은 모범답안과 견주어 직접 점수를 매겨 주세요.', 'sg.good': '잘 씀', 'sg.mid': '보통', 'sg.poor': '부족', 'sg.ungraded': '미채점', 'bd.mc': '객관식', 'bd.writing': '작문', 'bd.oral': '구술', 'bd.total': '합계',
    'result.pass': '합격선(60점) 통과 🎉', 'result.fail': '합격선(60점)까지 조금 더!', 'result.practice': '연습 모드 결과입니다.',
    'result.estLevel': '예상 배정 단계: {0}',
    'result.levelDisclaimer': '※ 이 점수는 실제 배정 점수가 아니라 <b>연습용 예상치</b>입니다. 실제 사전평가는 <b>필기 75점(객관식 48문항 72점 + 작문 2문항 3점) + 구술 25점 = 100점</b>이며, 객관식과 작문은 여기서 자동 채점되지만 <b>구술은 직접 매겨야</b> 총점이 나옵니다. 또한 <b>구술이 3점 미만이면 0단계</b>로 배정됩니다. 정확한 단계는 시험 당일 점수로 정해집니다.',
    'result.paperScore': '필기(객관식+작문)',
    'result.paperOf': '{0} / {1}점',
    'result.wFrac': '작문 {0}문항 중 {1}문항 정답',
    'sg.noteAuto': '작문은 답안 내용을 보고 자동으로 채점했습니다.',
    'sg.headOverride': '직접 다시 매기기',
    'bd.autoTag': '자동',
    'auto.ok': '정답입니다 ✅',
    'auto.no': '오답입니다 ❌',
    'auto.empty': '작성한 답안이 없습니다 ❌',
    'result.oralFloor': '구술 3점 미만',
    'auto.task': '과제 수행 (①②③④ 각 2.5점)',
    'auto.checkHead': '점검 항목 (점수에 넣지 않음)',
    'auto.len': '분량',
    'auto.style': '문체',
    'auto.title': '제목',
    'auto.flow': '문장 연결',
    'auto.w.over': '200칸을 넘습니다',
    'auto.w.short': '조금 짧습니다',
    'auto.w.mixed': '문체가 섞였습니다',
    'auto.w.titled': '제목은 쓰지 않습니다',
    'auto.capped': '분량이 모자라 점수에 상한을 두었습니다. 네 갈래를 다 다루기에는 글이 너무 짧습니다.',
    'auto.noteNat': '※ 공식 배점은 <b>작문형 10점 = 4문항 × 2.5점</b>(법무부·한국이민재단 공개)이고, 그 안의 세부 채점 기준은 <b>법령상 비공개</b>입니다. 여기 점수는 네 갈래를 <b>다뤘는지만</b> 본 학습용 근사치이며, <b>어휘·문법의 정확성과 내용의 깊이는 채점하지 않았습니다</b>. 실제 시험은 감독관이 직접 읽고 채점합니다.',
    'auto.notePre': '※ 실제 사전평가의 단답형 주관식은 1문항 1.5점이며, 부분점수가 있는지는 공개되어 있지 않습니다. △는 연습용 표시입니다.',
    'auto.mid': '문법은 맞지만 표현이 아쉽습니다 △',
    'auto.w.choppy': '문장이 너무 적습니다',
    'auto.overNote': '200칸을 넘겼습니다. 실제 시험지는 200칸 원고지 1장뿐이라 넘긴 부분은 쓸 자리가 없습니다. 여기서도 앞 200칸까지만 채점했습니다.',
    'style.formal': '습니다체',
    'style.polite': '해요체',
    'style.plain': '문어체',
    'style.casual': '반말',
    'auto.w.banmal': '반말은 시험 답안에 쓰지 않습니다',
    'count.sent': '{0}문장',
    'track.nat': '귀화 종합평가', 'track.perm': '영주 종합평가', 'track.pre': '사회통합 사전평가',
    'review.unanswered': '선택 안 함', 'review.emptyWrite': '작성한 답안이 없습니다.', 'review.emptyOral': '메모한 내용이 없습니다.',
    'stats.total': '총 푼 문제', 'stats.acc': '전체 정답률', 'stats.noHistory': '아직 모의고사 기록이 없습니다.',
    'wrong.empty': '틀린 문제가 없습니다. 잘하고 있어요! 👏', 'writing.empty': '해당 유형의 문제가 없습니다.',
    'guide.show': '💡 도움말 보기', 'guide.hide': '💡 도움말 숨기기', 'writing.draftPh': '여기에 답을 작성해 보세요 (200자 이내)',
    'model.show': '📝 모범답안 보기', 'model.hide': '📝 모범답안 숨기기', 'review.model': '모범답안',
    'resume.banner': '📌 진행 중인 모의고사 이어서 풀기 ({0}/{1})', 'exam.resume': '이어서 풀기 ({0}/{1})',
    'nav.title': '답안지', 'nav.answered': '{0}/{1} 답변 완료', 'nav.question': '{0}번 문항',
    'nav.legendDone': '답한 것', 'nav.legendFlag': '헷갈리는 것', 'nav.legendTodo': '안 푼 것',
    'quiz.flag': '헷갈림 표시', 'quiz.unflag': '표시 해제',
    'confirm.discardMock': '진행 중인 모의고사 기록이 사라집니다. 새로 시작할까요?', 'toast.resumed': '이어서 풉니다.',
    'resume.practice': '📌 이어서 풀기 · {0} ({1}/{2})', 'practice.allLabel': '전체',
    'confirm.submit': '제출하고 채점할까요?', 'confirm.clearWrong': '오답노트를 모두 비울까요?', 'confirm.resetStats': '학습 통계와 기록을 모두 초기화할까요?',
    'toast.clearedWrong': '오답노트를 비웠습니다.', 'toast.resetStats': '초기화했습니다.', 'toast.noQ': '풀 수 있는 문제가 없습니다. 동기화를 먼저 해주세요.', 'toast.timeUp': '시간 종료! 자동 채점합니다.',
    'count.char': '{0}자',
    /* A2 오답노트 숙련 원장 */
    'wrong.desc2': '틀린 문제가 모입니다. <b>두 번 연속</b> 맞히면 목록에서 졸업합니다.',
    'wrong.miss': '{0}회 틀림', 'wrong.almost': '한 번 더 맞히면 졸업',
    /* F: 오답노트 — 답 가리고 다시 풀기 + 문항별 삭제 */
    'wrong.desc3': '틀린 문제가 모입니다. 답은 가려져 있고, 보기를 고르거나 답을 다시 쓰면 그 자리에서 채점합니다. <b>두 번 연속</b> 맞히면 목록에서 졸업합니다.',
    'wrong.del': '삭제', 'wrong.confirmDel': '이 문제를 오답노트에서 지울까요?', 'wrong.deleted': '오답노트에서 지웠습니다.',
    'wrong.grad': '졸업! 이 문제는 목록에서 빠집니다. 🎓', 'wrong.retry': '다시 풀기',
    /* G: 듣고 말하기 */
    'listen.head': '🎧 듣고 말하기', 'listen.play': '▶ 듣기', 'listen.replay': '↻ 다시 듣기', 'listen.stop': '■ 멈춤',
    'listen.script': '대본 보기', 'listen.scriptHide': '대본 숨기기',
    'qspeak.play': '🔊 들어 보기', 'qspeak.replay': '↻ 다시 듣기', 'qspeak.stop': '■ 멈춤',
    'tts.open': '🔊 소리 설정', 'tts.close': '🔊 소리 설정 닫기',
    'tts.speed': '읽는 속도', 'tts.slow': '느리게', 'tts.mid': '보통', 'tts.fast': '빠르게',
    'tts.voice': '음성', 'tts.test': '▶ 들어 보기',
    'tts.found': '이 기기에서 쓸 수 있는 한국어 음성 {0}개',
    'tts.none': '이 기기에는 한국어 음성이 없습니다.',
    'tts.iosNote': '읽어 주는 소리는 기기에 깔려 있는 음성을 그대로 씁니다. <b>아이폰·아이패드의 브라우저와 맥의 사파리</b>는 처음부터 깔려 있는 음성만 쓸 수 있어, 설정에서 내려받은 고품질 한국어 음성에는 닿지 못합니다 — 애플 브라우저 엔진의 제한이라 앱에서 고칠 수 없습니다. 맥에서는 크롬을 쓰면 내려받은 음성이 잡힙니다.<br><br><b>아이폰에서 좋은 음성으로 듣는 법:</b> 먼저 설정 → 손쉬운 사용 → 읽기 및 말하기 에서 「선택 항목 말하기」를 켜세요. 그다음 문제의 한국어를 길게 눌러 선택하고 「말하기」를 누르면, 내려받은 그 음성으로 읽어 줍니다. 스위치를 켜지 않으면 길게 눌러도 메뉴에 「말하기」가 안 나옵니다. (iOS 18 까지는 「음성 콘텐츠」라는 이름이었습니다.)<br><br><b>듣고 말하기 문항에는 쓰지 마세요</b> — 그 문항은 대본을 일부러 숨겨 둡니다. 좋은 소리를 들으려고 대본을 펼치면 듣기 연습이 읽기 연습이 됩니다. 그 문항은 위의 🔊 를 그대로 쓰세요.',
    'listen.hint': '먼저 소리만 듣고 답해 보세요. 대본은 답한 뒤에 확인하는 것이 좋습니다.',
    'gloss.title': '어휘 (모르는 낱말 뜻 보기)',
    'listen.no': '이 브라우저는 음성 재생을 지원하지 않습니다. 대본을 보고 연습하세요.',
    /* A3 시험일 카운트다운 */
    'examdate.title': '시험일 설정', 'examdate.set': '설정', 'examdate.clear': '지우기',
    'examdate.dday': 'D-{0}', 'examdate.today': 'D-DAY',
    'examdate.pace': '하루 권장: 문항 {0}개', 'examdate.left': '남은 문항 {0}개',
    'examdate.past': '시험일이 지났습니다. 새 시험일을 설정하세요',
    'examdate.hint': '시험 날짜를 정하면 하루 권장 학습량을 알려드립니다.',
    /* A4 결과 점수 분리 */
    'result.mcScore': '객관식', 'result.mcOf': '{0} / 65점',
    'result.estTotal': '자가채점 포함 추정 총점', 'result.estOf': '{0} / 100',
    'result.ungradedN': '미채점 {0}개 · 채점하면 총점이 나옵니다',
    'result.mcOnly': '객관식만으로 {0} / 65',
    /* A5 통계 → 연습 */
    'stats.practiceCat': '이 영역만 연습', 'stats.cover': '본 문항 {0}/{1}', 'practice.weak': '약점 우선', 'practice.weakSub': '틀린 영역을 더 자주',
    'diff.all': '전체', 'diff.hard': '문장형', 'diff.easy': '단어형', 'diff.long': '긴 지문',
    'diff.hint': '보기 네 개가 모두 문장인 문제만 풉니다. 교재 실전 문제가 이 꼴입니다.', 'diff.hintEasy': '보기가 짧은 낱말인 기본 문제만 풉니다.',
    'diff.hintLong': '읽을 글이 200자를 넘는 문제만 풉니다. 실제 시험에서 시간을 가장 많이 잡아먹는 문제입니다.',
    /* A6 구술 가리고 말하기 */
    'oral.recite': '모범답안을 가린 채로 소리 내어 답해 보세요.',
    'oral.reveal': '모범답안 보기', 'oral.hideModel': '모범답안 숨기기',
    'oral.selfHead': '스스로 평가', 'oral.good': '잘함', 'oral.mid': '보통', 'oral.poor': '부족',
    'oral.saved': '기록했습니다.',
    /* E: 원고지 작성법 가이드(종합평가 작문 전용) */
    'wongoji.title': '원고지 작성법 (실제 시험은 원고지에 씁니다)',
    'wongoji.body': '<ul><li>① 한글은 한 칸에 한 글자씩 쓴다.</li><li>② 두 자리 이상 숫자와 알파벳 소문자는 한 칸에 2자씩, 한 자리 숫자·대문자는 한 칸에 1자.</li><li>③ 글 첫머리와 새 문단은 첫 칸을 비우고 둘째 칸부터 쓴다.</li><li>④ 둘째 줄부터는 띄어쓰기와 관계없이 줄 맨 앞 칸부터 채워 쓴다.</li><li>⑤ 쉼표(,)·마침표(.) 뒤는 칸을 비우지 않고, 물음표(?)·느낌표(!) 뒤는 한 칸 비운다.</li><li>⑥ 문장부호는 줄 첫 칸에 쓰지 않고 앞 줄 끝 칸에 함께 쓴다.</li><li>⑦ \'수 있다/없다\', \'것 같다\', 한글 수와 단위 명사(\'세 명\') 등은 띄어 쓴다.</li></ul>',
  },
  zh: {
    'app.title': '归化考试练习', 'app.sync': '同步',
    'home.mock.t': '模拟考试', 'home.mock.s': '像真实考试一样作答',
    'home.practice.t': '分领域练习', 'home.practice.s': '按9个领域练习',
    'home.writing.t': '写作·口试练习', 'home.writing.s': '按主题说·写',
    'home.typing.t': '打字练习', 'home.typing.s': '跟着打作文范文',
    'home.wrong.t': '错题本', 'home.stats.t': '学习统计', 'home.stats.s': '查看正确率·记录',
    'practice.title': '分领域练习', 'practice.desc': '逐题作答，立即查看答案与解析。', 'practice.all': '全部随机',
    'exam.org': '社会统合项目 (KIIP)', 'exam.title': '归化用综合评价', 'exam.subtitle': '笔试模拟考试',
    'exam.name': '姓 名', 'exam.namePh': '输入姓名', 'exam.no': '准考证号', 'exam.noticeTitle': '注意事项',
    'exam.n1': '归化用综合评价为 <b>选择题36题(65分) + 写作(10分) + 口试(25分) = 100分</b>，<b>60分以上合格</b>。',
    'exam.n2': '本模拟考试 <b>笔试(选择题+写作)在60分钟内</b>完成，随后继续练习<b>口试题</b>。',
    'exam.n3': '选择题从①②③④中选一个，写作在<b>200字以内</b>完成。',
    'exam.n4': '选择题和写作都会自动评分。只有口试需要你对照范文自己打分。',
    'exam.n5': '真实考试的口试为单独的10分钟环节。修完社会统合项目第5阶段并合格时，<b>可免除归化面试</b>。',
    'common.cancel': '取消', 'common.home': '返回主页', 'exam.start': '开始考试',
    'quiz.prev': '← 上一题', 'quiz.next': '下一题 →', 'quiz.result': '查看结果', 'quiz.submit': '提交并评分',
    'writing.title': '写作·口试练习', 'seg.writing': '写作', 'seg.oral': '口试',
    'result.title': '评分结果', 'result.unit': '分', 'result.reviewHead': '重新查看题目', 'result.retryWrong': '只重做错题', 'result.retrySame': '用同一套题再做一次',
    'wrong.title': '错题本', 'wrong.desc': '答错的题会汇集在这里，答对后将从列表中消失。', 'wrong.start': '做错题', 'wrong.clear': '清空错题本',
    'stats.title': '学习统计', 'stats.recentHead': '最近的模拟考试记录', 'stats.reset': '重置统计', 'writeCount.suffix': ' / 200字',
    'sync.ready': '准备完成 · 共{0}题 (选择题{1})', 'sync.never': '点击同步即可获取最新题目。',
    'sync.offline': '离线 — 使用上次同步的{0}题继续', 'sync.first': '尚未获取题目。请联网后点击同步。',
    'sync.synced': '已同步到最新题目 · 共{0}题',
    'toast.syncing': '正在获取最新题目…', 'toast.syncDone': '同步完成！共{0}题', 'toast.offline': '请检查网络连接。可使用已保存的题目继续。', 'toast.syncFail': '未能获取题目。',
    'bankInfo': '题库版本：{0} · 选择题{1}题 · 上次同步：{2}', 'noSync': '无',
    'credit.html': '<span class="cred-mission">社会统合项目 综合评价·事前评价 练习</span><span class="cred-links">非法务部·韩国移民财团的官方考试，为个人制作的练习资料。</span>',
    'wrongCount': '错题 {0} 道', 'cat.count': '{0}题',
    'banner.mc': '【选择题】  {0} / {1}', 'banner.writing': '【写作】  {0} / {1}  ·  200字以内', 'banner.oral': '【口试】  {0} / {1}  ·  请朗读作答',
    'fb.correct': '回答正确！✅', 'fb.wrong': '回答错误 ❌  正确答案：{0}',
    'write.phWrite': '请在此作答（200字以内）', 'write.phOral': '请朗读作答。（也可记下要点 — 可选）',
    'result.frac': '选择题{0}题中答对{1}题', 'result.fracMore': ' · 写作·口试请在下方自行确认',
    'sg.head': '自己打分', 'sg.note': '本次有写作题没能自动评分。那道题请对照范文自己打分。', 'sg.good': '写得好', 'sg.mid': '一般', 'sg.poor': '不足', 'sg.ungraded': '未评分', 'bd.mc': '选择题', 'bd.writing': '写作', 'bd.oral': '口试', 'bd.total': '合计',
    'result.pass': '已达合格线（60分）🎉', 'result.fail': '距合格线（60分）还差一点！', 'result.practice': '这是练习模式的结果。',
    'result.estLevel': '预计分配阶段：{0}',
    'result.levelDisclaimer': '※ 此分数不是实际分配分数，而是 <b>练习用预估值</b>。实际事前评价为 <b>笔试75分（选择题48题72分 + 写作2题3分）+ 口试25分 = 100分</b>；选择题和写作在这里自动评分，但 <b>口试需要你自己打分</b>才能得出总分。另外 <b>口试不足3分则分配到0阶段</b>。准确阶段以考试当天分数为准。',
    'result.paperScore': '笔试(选择题+写作)',
    'result.paperOf': '{0} / {1}分',
    'result.wFrac': '写作{0}题中答对{1}题',
    'sg.noteAuto': '写作已根据你的答题内容自动评分。',
    'sg.headOverride': '自己重新打分',
    'bd.autoTag': '自动',
    'auto.ok': '答对了 ✅',
    'auto.no': '答错了 ❌',
    'auto.empty': '没有作答 ❌',
    'result.oralFloor': '口试不足3分',
    'auto.task': '任务完成度 (①②③④ 各2.5分)',
    'auto.checkHead': '检查项 (不计入分数)',
    'auto.len': '篇幅',
    'auto.style': '文体',
    'auto.title': '标题',
    'auto.flow': '句子衔接',
    'auto.w.over': '超过200格',
    'auto.w.short': '略短',
    'auto.w.mixed': '文体混用',
    'auto.w.titled': '不要写标题',
    'auto.capped': '篇幅不足，分数已设上限。这么短的篇幅不可能把四个小点都写到。',
    'auto.noteNat': '※ 官方分值为 <b>写作10分 = 4题 × 2.5分</b>（法务部·韩国移民财团公开），其内部的细则评分标准 <b>依法不公开</b>。这里的分数只看四个小点 <b>有没有写到</b>，是练习用的近似值，<b>没有评判用词语法的准确性和内容的深度</b>。真实考试由监考官阅卷评分。',
    'auto.notePre': '※ 真实事前评价的简答主观题为每题1.5分，是否有部分分数并未公开。△ 是练习用的标记。',
    'auto.mid': '语法对了，但表达欠妥 △',
    'auto.w.choppy': '句子太少',
    'auto.overNote': '超过了200格。真实考试只有一张200格稿纸，超出部分没有地方可写。这里也只评了前200格。',
    'style.formal': '습니다体',
    'style.polite': '해요体',
    'style.plain': '书面体',
    'style.casual': '半语',
    'auto.w.banmal': '考试答案不用半语',
    'count.sent': '{0}句',
    'track.nat': '归化综合评价', 'track.perm': '永居综合评价', 'track.pre': '社会统合事前评价',
    'review.unanswered': '未作答', 'review.emptyWrite': '没有作答内容。', 'review.emptyOral': '没有记录内容。',
    'stats.total': '已做题数', 'stats.acc': '总正确率', 'stats.noHistory': '还没有模拟考试记录。',
    'wrong.empty': '没有错题，做得很好！👏', 'writing.empty': '没有该类型的题目。',
    'guide.show': '💡 查看提示', 'guide.hide': '💡 隐藏提示', 'writing.draftPh': '请在此作答（200字以内）',
    'model.show': '📝 查看范文', 'model.hide': '📝 隐藏范文', 'review.model': '范文',
    'resume.banner': '📌 继续上次的模拟考试 ({0}/{1})', 'exam.resume': '继续作答 ({0}/{1})',
    'nav.title': '答题卡', 'nav.answered': '{0}/{1} 已作答', 'nav.question': '第{0}题',
    'nav.legendDone': '已作答', 'nav.legendFlag': '不确定', 'nav.legendTodo': '未作答',
    'quiz.flag': '标记不确定', 'quiz.unflag': '取消标记',
    'confirm.discardMock': '正在进行的模拟考试记录将被删除。要重新开始吗？', 'toast.resumed': '继续作答。',
    'resume.practice': '📌 继续上次练习 — {0} ({1}/{2})', 'practice.allLabel': '全部',
    'confirm.submit': '要提交并评分吗？', 'confirm.clearWrong': '要清空错题本吗？', 'confirm.resetStats': '要重置所有学习统计和记录吗？',
    'toast.clearedWrong': '已清空错题本。', 'toast.resetStats': '已重置。', 'toast.noQ': '没有可作答的题目。请先同步。', 'toast.timeUp': '时间到！自动评分。',
    'count.char': '{0}字',
    /* A2 错题熟练度台账 */
    'wrong.desc2': '答错的题会汇集在这里。<b>连续两次</b>答对就从列表毕业。',
    'wrong.miss': '错{0}次', 'wrong.almost': '再答对一次就毕业',
    'wrong.desc3': '答错的题会汇集在这里。答案已隐藏，选择选项或重新作答后当场评分。<b>连续两次</b>答对就从列表毕业。',
    'wrong.del': '删除', 'wrong.confirmDel': '要把这道题从错题本中删除吗？', 'wrong.deleted': '已从错题本删除。',
    'wrong.grad': '毕业！这道题将从列表中移除。🎓', 'wrong.retry': '再做一次',
    'listen.head': '🎧 听后说', 'listen.play': '▶ 播放', 'listen.replay': '↻ 再听一次', 'listen.stop': '■ 停止',
    'listen.script': '查看文本', 'listen.scriptHide': '隐藏文本',
    'qspeak.play': '🔊 朗读', 'qspeak.replay': '↻ 再听一次', 'qspeak.stop': '■ 停止',
    'tts.open': '🔊 声音设置', 'tts.close': '🔊 收起声音设置',
    'tts.speed': '朗读速度', 'tts.slow': '慢', 'tts.mid': '正常', 'tts.fast': '快',
    'tts.voice': '声音', 'tts.test': '▶ 试听',
    'tts.found': '这台设备上可用的韩语语音：{0} 个',
    'tts.none': '这台设备上没有韩语语音。',
    'tts.iosNote': '朗读用的是你设备里装的语音。<b>iPhone / iPad 的浏览器，还有 Mac 上的 Safari</b>，都只能用系统预装的那个 —— 你在「设置」里下载的高音质韩语它们拿不到。这是苹果浏览器内核的限制，App 改不了。<b>Mac 上改用 Chrome 就能用上下载的语音。</b><br><br><b>iPhone 上想用好语音：</b>先到 设置 → 无障碍 → 阅读与朗读，打开「朗读所选内容」。然后长按题目的韩文选中，点菜单里的「朗读」。这条路走的是系统朗读，用的就是你下载的那个语音。开关没打开的话，长按菜单里不会出现「朗读」。（iOS 26 里第一项还叫「辅助功能」；iOS 18 及更早是「辅助功能 → 朗读内容」。）<br><br><b>听力题别这样用</b> —— 那种题的原文是故意藏起来的，为了听好声音把它翻出来，听力练习就变成阅读练习了。那种题就用上面的 🔊。',
    'listen.hint': '请先只听声音作答。文本最好在回答之后再确认。',
    'gloss.title': '生词（点开看词义）',
    'listen.no': '此浏览器不支持语音播放。请看文本进行练习。',
    /* A3 考试日倒计时 */
    'examdate.title': '设置考试日', 'examdate.set': '设置', 'examdate.clear': '清除',
    'examdate.dday': '倒数{0}天', 'examdate.today': '就是今天',
    'examdate.pace': '每天建议：{0}题', 'examdate.left': '剩余{0}题',
    'examdate.past': '考试日已过 — 请设置新的考试日',
    'examdate.hint': '设定考试日期后，会告诉你每天建议做多少题。',
    /* A4 成绩分开显示 */
    'result.mcScore': '选择题', 'result.mcOf': '{0} / 65分',
    'result.estTotal': '含自评的预估总分', 'result.estOf': '{0} / 100',
    'result.ungradedN': '还有{0}题未评分 — 评分后才能算出总分',
    'result.mcOnly': '仅选择题 {0} / 65',
    /* A5 统计 → 练习 */
    'stats.practiceCat': '只练这个领域', 'stats.cover': '做过 {0}/{1}', 'practice.weak': '弱项优先', 'practice.weakSub': '答错多的领域出得更频繁',
    'diff.all': '全部', 'diff.hard': '整句型', 'diff.easy': '短词型', 'diff.long': '长文题',
    'diff.hint': '只练「四个选项都是整整一句话」的题。教材实战题是这种。', 'diff.hintEasy': '只练「选项是短词」的基础题。',
    'diff.hintLong': '只练「要读的文章超过200字」的题。真实考试中最花时间的就是这些。',
    /* A6 口试遮住作答 */
    'oral.recite': '请遮住范文，先出声作答一遍。',
    'oral.reveal': '查看参考答案', 'oral.hideModel': '隐藏参考答案',
    'oral.selfHead': '自我评价', 'oral.good': '答得好', 'oral.mid': '一般', 'oral.poor': '不足',
    'oral.saved': '已记录。',
    /* E: 答题纸书写规则（综合评价写作专用） */
    'wongoji.title': '答题纸书写规则（正式考试须书写在答题纸上）',
    'wongoji.body': '<ul><li>① 韩文每格写一个字。</li><li>② 两位数以上的数字和小写字母每格写2个字符，个位数数字和大写字母每格写1个字符。</li><li>③ 文章开头和新段落要空出第一格，从第二格开始写。</li><li>④ 从第二行开始，无论是否需要空格，都从行首格开始填满书写。</li><li>⑤ 逗号(,)和句号(.)后不空格，问号(?)和感叹号(!)后空一格。</li><li>⑥ 标点符号不写在行首格，而是与上一行末格一起书写。</li><li>⑦ “수 있다/없다”（能/不能）、“것 같다”（好像）、韩文数词与量词（如“세 명”）等要分开书写（空格）。</li></ul>',
  },
};
/* === vi/th UI 번역 주입(빌드 외부 데이터) === */
I18N.vi = {"gloss.title": "Từ vựng (xem nghĩa từ chưa biết)", "result.retrySame": "Làm lại chính đề này", "app.title": "Luyện thi nhập tịch", "app.sync": "Đồng bộ", "home.mock.t": "Thi thử", "home.mock.s": "Làm bài như thi thật", "home.practice.t": "Luyện theo lĩnh vực", "home.practice.s": "Luyện theo 9 lĩnh vực", "home.writing.t": "Luyện viết · vấn đáp", "home.writing.s": "Nói · viết theo chủ đề", "home.typing.t": "Luyện gõ phím", "home.typing.s": "Gõ theo bài văn mẫu", "home.wrong.t": "Sổ câu sai", "home.stats.t": "Thống kê học tập", "home.stats.s": "Xem tỷ lệ đúng · lịch sử", "practice.title": "Luyện theo lĩnh vực", "practice.desc": "Làm từng câu rồi xem ngay đáp án · lời giải.", "practice.all": "Ngẫu nhiên toàn bộ", "exam.org": "Chương trình Hội nhập xã hội (KIIP)", "exam.title": "Đánh giá tổng hợp dùng cho nhập tịch", "exam.subtitle": "Thi thử phần thi viết", "exam.name": "Họ tên", "exam.namePh": "Nhập họ tên", "exam.no": "Số báo danh", "exam.noticeTitle": "Lưu ý", "exam.n1": "Đánh giá tổng hợp dùng cho nhập tịch gồm <b>trắc nghiệm 36 câu (65 điểm) + tự luận viết (10 điểm) + vấn đáp (25 điểm) = 100 điểm</b>, <b>đạt 60 điểm trở lên là đậu</b>.", "exam.n2": "Bài thi thử này làm <b>phần viết (trắc nghiệm + tự luận) trong 60 phút</b>, sau đó luyện tiếp <b>phần vấn đáp</b>.", "exam.n3": "Trắc nghiệm chọn một trong ①②③④, phần tự luận viết <b>trong 200 chữ</b>.", "exam.n4": "Trắc nghiệm và phần viết được chấm tự động. Chỉ phần vấn đáp bạn tự cho điểm bằng đáp án mẫu.", "exam.n5": "Phần vấn đáp ở kỳ thi thật là một phiên riêng 10 phút. Khi hoàn thành giai đoạn 5 của Chương trình Hội nhập xã hội + thi đậu thì <b>có thể được miễn phỏng vấn nhập tịch</b>.", "common.cancel": "Hủy", "common.home": "Về trang chủ", "exam.start": "Bắt đầu thi", "quiz.prev": "← Câu trước", "quiz.next": "Câu sau →", "quiz.result": "Xem kết quả", "quiz.submit": "Nộp bài và chấm điểm", "writing.title": "Luyện viết · vấn đáp", "seg.writing": "Viết", "seg.oral": "Vấn đáp", "result.title": "Kết quả chấm điểm", "result.unit": " điểm", "result.reviewHead": "Xem lại câu hỏi", "result.retryWrong": "Làm lại chỉ những câu sai", "wrong.title": "Sổ câu sai", "wrong.desc": "Những câu đã làm sai sẽ được gom lại đây. Làm đúng thì câu đó biến khỏi danh sách.", "wrong.start": "Làm câu sai", "wrong.clear": "Xóa sổ câu sai", "stats.title": "Thống kê học tập", "stats.recentHead": "Lịch sử thi thử gần đây", "stats.reset": "Đặt lại thống kê", "writeCount.suffix": " / 200 chữ", "sync.ready": "Đã sẵn sàng · tổng {0} câu (trắc nghiệm {1})", "sync.never": "Nhấn Đồng bộ để tải về câu hỏi mới nhất.", "sync.offline": "Ngoại tuyến — tiếp tục với {0} câu đã đồng bộ lần cuối", "sync.first": "Bạn chưa tải về câu hỏi nào. Hãy kết nối Internet rồi nhấn Đồng bộ.", "sync.synced": "Đã đồng bộ về câu hỏi mới nhất · tổng {0} câu", "toast.syncing": "Đang tải câu hỏi mới nhất…", "toast.syncDone": "Đồng bộ xong! Tổng {0} câu", "toast.offline": "Hãy kiểm tra kết nối Internet. Bạn có thể tiếp tục với câu hỏi đã lưu.", "toast.syncFail": "Không tải được câu hỏi.", "bankInfo": "Phiên bản bộ câu hỏi: {0} · trắc nghiệm {1} câu · đồng bộ lần cuối: {2}", "noSync": "Không có", "wrongCount": "{0} câu sai", "cat.count": "{0} câu", "banner.mc": "【Trắc nghiệm】  {0} / {1}", "banner.writing": "【Tự luận viết】  {0} / {1}  ·  trong 200 chữ", "banner.oral": "【Vấn đáp】  {0} / {1}  ·  nói thành tiếng", "fb.correct": "Chính xác! ✅", "fb.wrong": "Sai rồi ❌  Đáp án: {0}", "write.phWrite": "Viết câu trả lời của bạn ở đây (trong 200 chữ)", "write.phOral": "Hãy trả lời thành tiếng. (Bạn có thể ghi chú ý chính — tùy chọn)", "result.frac": "Đúng {1}/{0} câu trắc nghiệm", "result.fracMore": " · Phần viết · vấn đáp hãy tự kiểm tra ở bên dưới", "sg.head": "Tự cho điểm", "sg.note": "Lần này có câu viết không chấm tự động được. Hãy đối chiếu bài mẫu và tự cho điểm câu đó.", "sg.good": "Tốt", "sg.mid": "Trung bình", "sg.poor": "Chưa đạt", "sg.ungraded": "Chưa chấm", "bd.mc": "Trắc nghiệm", "bd.writing": "Viết", "bd.oral": "Vấn đáp", "bd.total": "Tổng", "result.pass": "Đã vượt mốc đậu (60 điểm) 🎉", "result.fail": "Cố thêm chút nữa để đạt mốc đậu (60 điểm)!", "result.practice": "Đây là kết quả ở chế độ luyện tập.", "result.estLevel": "Giai đoạn xếp lớp dự kiến: {0}", "result.levelDisclaimer": "※ Điểm này không phải điểm xếp lớp thực tế mà là <b>ước tính để luyện tập</b>. Đánh giá đầu vào thực tế gồm <b>phần thi viết 75 điểm (trắc nghiệm 48 câu 72 điểm + tự luận 2 câu 3 điểm) + vấn đáp 25 điểm = 100 điểm</b>; trắc nghiệm và tự luận được chấm tự động ở đây, nhưng <b>vấn đáp phải tự chấm</b> mới ra tổng điểm. Ngoài ra, <b>nếu vấn đáp dưới 3 điểm thì xếp giai đoạn 0</b>. Giai đoạn chính xác được quyết định theo điểm trong ngày thi.", "track.nat": "Đánh giá tổng hợp nhập tịch", "track.perm": "Đánh giá tổng hợp định cư", "track.pre": "Đánh giá đầu vào Hội nhập xã hội", "review.unanswered": "Chưa chọn", "review.emptyWrite": "Không có câu trả lời nào được viết.", "review.emptyOral": "Không có nội dung ghi chú nào.", "stats.total": "Tổng số câu đã làm", "stats.acc": "Tỷ lệ đúng tổng thể", "stats.noHistory": "Chưa có lịch sử thi thử nào.", "wrong.empty": "Không có câu sai nào. Bạn đang làm rất tốt! 👏", "writing.empty": "Không có câu hỏi thuộc loại này.", "guide.show": "💡 Xem gợi ý", "guide.hide": "💡 Ẩn gợi ý", "writing.draftPh": "Thử viết câu trả lời ở đây (trong 200 chữ)", "model.show": "📝 Xem đáp án mẫu", "model.hide": "📝 Ẩn đáp án mẫu", "review.model": "Đáp án mẫu", "resume.banner": "📌 Tiếp tục bài thi thử đang dở ({0}/{1})", "exam.resume": "Làm tiếp ({0}/{1})", "confirm.discardMock": "Bản ghi bài thi thử đang dở sẽ bị mất. Bắt đầu lại từ đầu chứ?", "toast.resumed": "Làm tiếp.", "resume.practice": "📌 Làm tiếp — {0} ({1}/{2})", "practice.allLabel": "Toàn bộ", "confirm.submit": "Nộp bài và chấm điểm chứ?", "confirm.clearWrong": "Xóa toàn bộ sổ câu sai chứ?", "confirm.resetStats": "Đặt lại toàn bộ thống kê và lịch sử học tập chứ?", "toast.clearedWrong": "Đã xóa sổ câu sai.", "toast.resetStats": "Đã đặt lại.", "toast.noQ": "Không có câu hỏi nào để làm. Hãy đồng bộ trước.", "toast.timeUp": "Hết giờ! Tự động chấm điểm.", "count.char": "{0} chữ", "wrong.desc2": "Những câu làm sai sẽ gom lại đây. Làm đúng <b>hai lần liên tiếp</b> thì câu đó tốt nghiệp khỏi danh sách.", "wrong.miss": "Sai {0} lần", "wrong.almost": "Đúng thêm một lần nữa là tốt nghiệp", "wrong.desc3": "Những câu làm sai sẽ gom lại đây. Đáp án được che đi; chọn phương án hoặc viết lại câu trả lời là chấm ngay tại chỗ. Đúng <b>hai lần liên tiếp</b> thì câu đó tốt nghiệp khỏi danh sách.", "wrong.del": "Xóa", "wrong.confirmDel": "Xóa câu này khỏi sổ câu sai chứ?", "wrong.deleted": "Đã xóa khỏi sổ câu sai.", "wrong.grad": "Tốt nghiệp! Câu này sẽ rời khỏi danh sách. 🎓", "wrong.retry": "Làm lại", "listen.head": "🎧 Nghe và nói", "listen.play": "▶ Nghe", "listen.replay": "↻ Nghe lại", "listen.stop": "■ Dừng", "listen.script": "Xem lời thoại", "listen.scriptHide": "Ẩn lời thoại", "listen.hint": "Hãy chỉ nghe âm thanh rồi trả lời trước. Nên xem lời thoại sau khi đã trả lời.", "listen.no": "Trình duyệt này không hỗ trợ phát giọng nói. Hãy xem lời thoại để luyện tập.", "examdate.title": "Đặt ngày thi", "examdate.set": "Đặt", "examdate.clear": "Xóa", "examdate.dday": "Còn {0} ngày", "examdate.today": "Đúng hôm nay", "examdate.pace": "Đề nghị mỗi ngày: {0} câu", "examdate.left": "Còn {0} câu", "examdate.past": "Ngày thi đã qua — hãy đặt ngày thi mới", "examdate.hint": "Đặt ngày thi để biết mỗi ngày nên làm bao nhiêu câu.", "result.mcScore": "Trắc nghiệm", "result.mcOf": "{0} / 65 điểm", "result.estTotal": "Tổng điểm ước tính (gồm tự chấm)", "result.estOf": "{0} / 100", "result.ungradedN": "Còn {0} câu chưa chấm — chấm xong mới ra tổng điểm", "result.mcOnly": "Chỉ trắc nghiệm {0} / 65", "stats.practiceCat": "Chỉ luyện lĩnh vực này", "practice.weak": "Ưu tiên điểm yếu", "practice.weakSub": "Lĩnh vực hay sai sẽ ra nhiều hơn", "oral.recite": "Hãy che đáp án mẫu và trả lời thành tiếng trước.", "oral.reveal": "Xem đáp án mẫu", "oral.hideModel": "Ẩn đáp án mẫu", "oral.selfHead": "Tự đánh giá", "oral.good": "Tốt", "oral.mid": "Trung bình", "oral.poor": "Chưa đạt", "oral.saved": "Đã ghi lại.", "wongoji.title": "Cách viết trên giấy có ô (bài thi thật viết trên giấy có ô)", "wongoji.body": "<ul><li>① Chữ Hàn viết mỗi ô một chữ.</li><li>② Số có từ hai chữ số trở lên và chữ cái thường viết mỗi ô 2 ký tự; số có một chữ số và chữ in hoa viết mỗi ô 1 ký tự.</li><li>③ Đầu bài và đoạn văn mới để trống ô đầu tiên, bắt đầu viết từ ô thứ hai.</li><li>④ Từ dòng thứ hai trở đi, viết kín từ ô đầu dòng, bất kể quy tắc cách chữ.</li><li>⑤ Sau dấu phẩy (,) và dấu chấm (.) không để trống ô, sau dấu chấm hỏi (?) và dấu chấm than (!) để trống một ô.</li><li>⑥ Không viết dấu câu ở ô đầu dòng mà viết cùng ô cuối của dòng trước.</li><li>⑦ Các cách diễn đạt như '수 있다/없다' (có thể/không thể), '것 같다' (hình như), số đếm tiếng Hàn với danh từ đơn vị (ví dụ '세 명')... đều phải cách chữ (để trống ô).</li></ul>", "result.paperScore": "Phần viết (trắc nghiệm + tự luận)", "result.paperOf": "{0} / {1} điểm", "result.wFrac": "Đúng {1}/{0} câu tự luận", "sg.noteAuto": "Phần viết đã được chấm tự động theo nội dung bài làm.", "sg.headOverride": "Tự chấm lại", "bd.autoTag": "tự động", "auto.ok": "Chính xác ✅", "auto.mid": "Đúng ngữ pháp nhưng cách diễn đạt chưa ổn △", "auto.no": "Sai rồi ❌", "auto.empty": "Không có bài làm ❌", "auto.task": "Thực hiện yêu cầu (①②③④ mỗi ý 2,5 điểm)", "auto.len": "Độ dài", "auto.style": "Văn phong", "result.oralFloor": "Vấn đáp dưới 3 điểm", "auto.checkHead": "Mục kiểm tra (không tính điểm)", "auto.title": "Tiêu đề", "auto.flow": "Liên kết câu", "auto.w.over": "Vượt quá 200 ô", "auto.w.short": "Hơi ngắn", "auto.w.mixed": "Lẫn lộn văn phong", "auto.w.titled": "Không viết tiêu đề", "auto.capped": "Bài quá ngắn nên điểm đã bị giới hạn. Với độ dài này không thể viết đủ bốn ý.", "auto.noteNat": "※ Thang điểm chính thức là <b>tự luận viết 10 điểm = 4 câu × 2,5 điểm</b> (Bộ Tư pháp · Quỹ Di trú Hàn Quốc công bố), còn tiêu chí chấm chi tiết bên trong thì <b>không được công khai theo quy định</b>. Điểm ở đây chỉ xét bạn <b>có đề cập</b> đủ bốn ý hay không, là giá trị gần đúng để luyện tập, <b>không chấm độ chính xác của từ vựng · ngữ pháp và chiều sâu nội dung</b>. Kỳ thi thật do giám thị trực tiếp đọc và chấm.", "auto.notePre": "※ Câu tự luận ngắn của kỳ đánh giá đầu vào thật là 1,5 điểm mỗi câu, và việc có điểm thành phần hay không thì không được công bố. Dấu △ chỉ là ký hiệu dùng khi luyện tập.", "auto.w.choppy": "Quá ít câu", "auto.overNote": "Bạn đã viết quá 200 ô. Bài thi thật chỉ có một tờ giấy ô 200 ô nên phần vượt quá không có chỗ để viết. Ở đây cũng chỉ chấm đến ô thứ 200.", "style.formal": "Thể -seumnida", "style.polite": "Thể -haeyo", "style.plain": "Thể viết", "style.casual": "Thể thân mật", "auto.w.banmal": "Không dùng thể thân mật trong bài thi", "count.sent": "{0} câu", "credit.html": "<span class=\"cred-mission\">Luyện thi Đánh giá tổng hợp · Đánh giá đầu vào (KIIP)</span><span class=\"cred-links\">Đây không phải kỳ thi chính thức của Bộ Tư pháp hay Quỹ Di trú Hàn Quốc, mà là tài liệu luyện tập do cá nhân biên soạn.</span>", "diff.all": "Tất cả", "diff.hard": "Dạng câu", "diff.easy": "Dạng từ", "diff.hint": "Chỉ làm những câu có cả 4 phương án là câu hoàn chỉnh. Đề thi thật trong giáo trình là dạng này.", "diff.hintEasy": "Chỉ làm những câu cơ bản có phương án là từ ngắn.", "member.joinQ": "Bạn chưa phải hội viên?", "member.joinD": "Hãy gửi thư đến địa chỉ dưới đây, tôi sẽ hướng dẫn.", "member.joinCopy": "Sao chép", "member.joinCopied": "Đã sao chép", "intro.title": "Luyện tập được căn theo đề thi thật", "intro.counts": "{0} · Trắc nghiệm {1} · Viết {2} · Vấn đáp {3}", "intro.p1": "Cơ cấu lĩnh vực của đề thi thử được căn theo <b>đề mẫu do Bộ Tư pháp công bố</b>.", "intro.p2": "Đề nhập tịch có <b>10 câu dành riêng cho nhập tịch</b> theo bảng thay thế của giáo trình.", "intro.p3": "Bấm giờ <b>đúng như kỳ thi thật</b>, câu sai được tự động lưu vào sổ câu sai.", "intro.p4": "Mỗi câu đều kèm nghĩa <b>tiếng Trung · tiếng Việt · tiếng Thái</b>.", "trial.try": "Làm thử miễn phí một bộ", "trial.done": "Bạn đã dùng hết lượt thử miễn phí của kỳ thi này", "trial.loading": "Đang tải đề thử…", "trial.endHead": "Bạn đã hoàn thành bài thử miễn phí.", "trial.endScore": "Trắc nghiệm đúng {1} / {2} · {0} điểm", "trial.endWrong": "{0} câu sai đã được lưu vào sổ câu sai.", "trial.b1": "Khi là hội viên, bạn có thêm {0} câu nữa.", "trial.b2": "Thi thử không giới hạn số lần.", "trial.b3": "Sổ câu sai cho phép làm lại đến khi đúng.", "trial.b4": "Có thêm ba bộ đề thi thử lấy từ giáo trình.", "member.trial_done": "Bạn đã dùng hết lượt thử miễn phí của kỳ thi này.\\nHãy trở thành hội viên để tiếp tục.", "member.price": "20.000 won · Dùng vĩnh viễn", "trial.b5": "Có thể chỉ chọn những câu khó có phương án là câu hoàn chỉnh.", "intro.p2perm": "Đề thường trú <b>loại bỏ các câu dành riêng cho nhập tịch</b>, nên bạn không phải học những gì không ra thi.", "member.priceNum": "20,000", "member.priceUnit": "원", "member.priceNote": "Thanh toán một lần · Dùng vĩnh viễn", "diff.long": "Bài đọc dài", "diff.hintLong": "Chỉ làm những câu có bài đọc trên 200 chữ. Đây là những câu tốn nhiều thời gian nhất trong kỳ thi thật.", "qspeak.play": "🔊 Nghe", "qspeak.replay": "↻ Nghe lại", "qspeak.stop": "■ Dừng", "tts.open": "🔊 Cài đặt âm thanh", "tts.close": "🔊 Đóng cài đặt âm thanh", "tts.speed": "Tốc độ đọc", "tts.slow": "Chậm", "tts.mid": "Bình thường", "tts.fast": "Nhanh", "tts.voice": "Giọng đọc", "tts.test": "▶ Nghe thử", "tts.found": "Giọng tiếng Hàn dùng được trên máy này: {0}", "tts.none": "Máy này không có giọng tiếng Hàn.", "tts.iosNote": "Giọng đọc là giọng đã cài sẵn trên máy của bạn. <b>Trình duyệt trên iPhone/iPad, và cả Safari trên Mac</b>, chỉ dùng được giọng cài sẵn — không chạm tới giọng tiếng Hàn chất lượng cao mà bạn tải về trong Cài đặt. Đây là giới hạn của lõi trình duyệt Apple, ứng dụng không sửa được. <b>Trên Mac, hãy dùng Chrome thì sẽ dùng được giọng đã tải.</b><br><br><b>Trên iPhone, cách nghe bằng giọng tốt:</b> Vào Cài đặt → Trợ năng → Đọc & Nói, bật «Đọc lựa chọn». Sau đó nhấn giữ phần tiếng Hàn của câu hỏi để chọn, rồi chạm «Đọc». Cách này dùng trình đọc của hệ thống nên dùng đúng giọng bạn đã tải. Nếu chưa bật công tắc đó thì menu nhấn giữ sẽ không có «Đọc».<br><br><b>Đừng dùng cách này cho câu nghe rồi nói</b> — những câu đó cố ý giấu lời thoại. Mở ra để nghe giọng đẹp thì bài luyện nghe biến thành bài luyện đọc. Với những câu đó hãy dùng 🔊 ở trên."};
I18N.th = {"gloss.title": "คำศัพท์ (ดูความหมายคำที่ไม่รู้)", "result.retrySame": "ทำชุดข้อสอบเดิมอีกครั้ง", "app.title": "ฝึกสอบแปลงสัญชาติ", "app.sync": "ซิงค์", "home.mock.t": "ทำข้อสอบจำลอง", "home.mock.s": "ทำเหมือนสอบจริง", "home.practice.t": "ฝึกแยกตามหมวด", "home.practice.s": "ฝึกตาม 9 หมวด", "home.writing.t": "ฝึกเขียน·พูด", "home.writing.s": "พูด·เขียนตามหัวข้อ", "home.typing.t": "ฝึกพิมพ์", "home.typing.s": "พิมพ์ตามเรียงความตัวอย่าง", "home.wrong.t": "สมุดข้อผิด", "home.stats.t": "สถิติการเรียน", "home.stats.s": "ดูอัตราถูก·ประวัติ", "practice.title": "ฝึกแยกตามหมวด", "practice.desc": "ทำทีละข้อแล้วดูเฉลย·คำอธิบายได้ทันที", "practice.all": "สุ่มทั้งหมด", "exam.org": "โครงการบูรณาการสังคม (KIIP)", "exam.title": "การประเมินรวมเพื่อแปลงสัญชาติ", "exam.subtitle": "ข้อสอบจำลองภาคข้อเขียน", "exam.name": "ชื่อ", "exam.namePh": "กรอกชื่อ", "exam.no": "เลขที่นั่งสอบ", "exam.noticeTitle": "ข้อควรทราบ", "exam.n1": "การประเมินรวมเพื่อแปลงสัญชาติคือ <b>ปรนัย 36 ข้อ (65 คะแนน) + เขียน (10 คะแนน) + พูด (25 คะแนน) = 100 คะแนน</b>, <b>ได้ 60 คะแนนขึ้นไปถือว่าผ่าน</b>", "exam.n2": "ข้อสอบจำลองนี้ให้ทำ <b>ภาคข้อเขียน (ปรนัย+เขียน) ภายใน 60 นาที</b> แล้วฝึก <b>ข้อสอบพูด</b> ต่อ", "exam.n3": "ปรนัยให้เลือกหนึ่งข้อจาก ①②③④ ส่วนการเขียนให้เขียน <b>ไม่เกิน 200 ตัวอักษร</b>", "exam.n4": "ปรนัยและการเขียนตรวจคะแนนอัตโนมัติ มีเพียงการพูดที่ต้องให้คะแนนเองจากคำตอบตัวอย่าง", "exam.n5": "การพูดในสอบจริงเป็นช่วงแยกต่างหาก 10 นาที เมื่อจบโครงการบูรณาการสังคมระดับ 5 + สอบผ่าน จะ <b>ได้รับการยกเว้นการสัมภาษณ์แปลงสัญชาติ</b>", "common.cancel": "ยกเลิก", "common.home": "กลับหน้าหลัก", "exam.start": "เริ่มสอบ", "quiz.prev": "← ก่อนหน้า", "quiz.next": "ถัดไป →", "quiz.result": "ดูผล", "quiz.submit": "ส่งและตรวจคะแนน", "writing.title": "ฝึกเขียน·พูด", "seg.writing": "เขียน", "seg.oral": "พูด", "result.title": "ผลการตรวจคะแนน", "result.unit": "คะแนน", "result.reviewHead": "ดูข้อสอบอีกครั้ง", "result.retryWrong": "ทำเฉพาะข้อที่ผิดอีกครั้ง", "wrong.title": "สมุดข้อผิด", "wrong.desc": "ข้อที่ตอบผิดจะถูกรวบรวมไว้ที่นี่ เมื่อตอบถูกจะหายไปจากรายการ", "wrong.start": "ทำข้อที่ผิด", "wrong.clear": "ล้างสมุดข้อผิด", "stats.title": "สถิติการเรียน", "stats.recentHead": "ประวัติข้อสอบจำลองล่าสุด", "stats.reset": "รีเซ็ตสถิติ", "writeCount.suffix": " / 200 ตัวอักษร", "sync.ready": "พร้อมแล้ว · ทั้งหมด {0} ข้อ (ปรนัย {1})", "sync.never": "กดซิงค์เพื่อรับข้อสอบล่าสุด", "sync.offline": "ออฟไลน์ — ดำเนินการด้วย {0} ข้อจากการซิงค์ครั้งล่าสุด", "sync.first": "ยังไม่ได้รับข้อสอบ กรุณาเชื่อมต่ออินเทอร์เน็ตแล้วกดซิงค์", "sync.synced": "ซิงค์เป็นข้อสอบล่าสุดแล้ว · ทั้งหมด {0} ข้อ", "toast.syncing": "กำลังรับข้อสอบล่าสุด…", "toast.syncDone": "ซิงค์เสร็จแล้ว! ทั้งหมด {0} ข้อ", "toast.offline": "กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต คุณสามารถทำต่อด้วยข้อสอบที่บันทึกไว้ได้", "toast.syncFail": "ไม่สามารถรับข้อสอบได้", "bankInfo": "เวอร์ชันคลังข้อสอบ: {0} · ปรนัย {1} ข้อ · ซิงค์ล่าสุด: {2}", "noSync": "ไม่มี", "wrongCount": "ข้อที่ผิด {0} ข้อ", "cat.count": "{0} ข้อ", "banner.mc": "【ปรนัย】  {0} / {1}", "banner.writing": "【เขียน】  {0} / {1}  ·  ไม่เกิน 200 ตัวอักษร", "banner.oral": "【พูด】  {0} / {1}  ·  พูดออกเสียง", "fb.correct": "ตอบถูก! ✅", "fb.wrong": "ตอบผิด ❌  คำตอบที่ถูก: {0}", "write.phWrite": "เขียนคำตอบของคุณที่นี่ (ไม่เกิน 200 ตัวอักษร)", "write.phOral": "ลองพูดตอบออกเสียงดู (จะจดประเด็นสำคัญไว้ก็ได้ — ไม่บังคับ)", "result.frac": "ตอบถูก {1} ข้อ จากปรนัย {0} ข้อ", "result.fracMore": " · เขียน·พูดให้ตรวจสอบเองด้านล่าง", "sg.head": "ให้คะแนนเอง", "sg.note": "ครั้งนี้มีข้อเขียนที่ตรวจอัตโนมัติไม่ได้ กรุณาเทียบกับคำตอบตัวอย่างแล้วให้คะแนนเองสำหรับข้อนั้น", "sg.good": "ดี", "sg.mid": "พอใช้", "sg.poor": "ยังไม่ดี", "sg.ungraded": "ยังไม่ประเมิน", "bd.mc": "ปรนัย", "bd.writing": "เขียน", "bd.oral": "พูด", "bd.total": "รวม", "result.pass": "ผ่านเกณฑ์ (60 คะแนน) 🎉", "result.fail": "อีกนิดเดียวก็ถึงเกณฑ์ (60 คะแนน)!", "result.practice": "นี่คือผลในโหมดฝึก", "result.estLevel": "ระดับที่คาดว่าจะได้รับการจัด: {0}", "result.levelDisclaimer": "※ คะแนนนี้ไม่ใช่คะแนนจัดระดับจริง แต่เป็น <b>ค่าประมาณสำหรับการฝึก</b> การประเมินเบื้องต้นจริงคือ <b>ภาคข้อเขียน 75 คะแนน (ปรนัย 48 ข้อ 72 คะแนน + เขียน 2 ข้อ 3 คะแนน) + พูด 25 คะแนน = 100 คะแนน</b> ปรนัยและเขียนตรวจอัตโนมัติที่นี่ แต่ <b>พูดต้องให้คะแนนเอง</b> จึงจะได้คะแนนรวม นอกจากนี้ <b>หากพูดได้ต่ำกว่า 3 คะแนนจะถูกจัดเป็นระดับ 0</b> ระดับที่แน่นอนจะกำหนดจากคะแนนในวันสอบ", "track.nat": "การประเมินรวมแปลงสัญชาติ", "track.perm": "การประเมินรวมถิ่นที่อยู่ถาวร", "track.pre": "การประเมินเบื้องต้นบูรณาการสังคม", "review.unanswered": "ไม่ได้เลือก", "review.emptyWrite": "ไม่มีคำตอบที่เขียนไว้", "review.emptyOral": "ไม่มีเนื้อหาที่จดไว้", "stats.total": "ข้อที่ทำทั้งหมด", "stats.acc": "อัตราถูกรวม", "stats.noHistory": "ยังไม่มีประวัติข้อสอบจำลอง", "wrong.empty": "ไม่มีข้อที่ผิด ทำได้ดีมาก! 👏", "writing.empty": "ไม่มีข้อสอบประเภทนี้", "guide.show": "💡 ดูคำแนะนำ", "guide.hide": "💡 ซ่อนคำแนะนำ", "writing.draftPh": "ลองเขียนคำตอบที่นี่ (ไม่เกิน 200 ตัวอักษร)", "model.show": "📝 ดูคำตอบตัวอย่าง", "model.hide": "📝 ซ่อนคำตอบตัวอย่าง", "review.model": "คำตอบตัวอย่าง", "resume.banner": "📌 ทำข้อสอบจำลองที่ค้างไว้ต่อ ({0}/{1})", "exam.resume": "ทำต่อ ({0}/{1})", "confirm.discardMock": "ประวัติข้อสอบจำลองที่ทำค้างไว้จะหายไป จะเริ่มใหม่หรือไม่?", "toast.resumed": "ทำต่อจากเดิม", "resume.practice": "📌 ทำต่อ — {0} ({1}/{2})", "practice.allLabel": "ทั้งหมด", "confirm.submit": "จะส่งและตรวจคะแนนหรือไม่?", "confirm.clearWrong": "จะล้างสมุดข้อผิดทั้งหมดหรือไม่?", "confirm.resetStats": "จะรีเซ็ตสถิติและประวัติการเรียนทั้งหมดหรือไม่?", "toast.clearedWrong": "ล้างสมุดข้อผิดแล้ว", "toast.resetStats": "รีเซ็ตแล้ว", "toast.noQ": "ไม่มีข้อสอบให้ทำ กรุณาซิงค์ก่อน", "toast.timeUp": "หมดเวลา! ตรวจคะแนนอัตโนมัติ", "count.char": "{0} ตัวอักษร", "wrong.desc2": "ข้อที่ตอบผิดจะถูกรวบรวมไว้ที่นี่ ตอบถูก <b>สองครั้งติดต่อกัน</b> ก็จะจบการศึกษาออกจากรายการ", "wrong.miss": "ผิด {0} ครั้ง", "wrong.almost": "ตอบถูกอีกครั้งก็จบการศึกษา", "wrong.desc3": "ข้อที่ตอบผิดจะถูกรวบรวมไว้ที่นี่ คำตอบถูกซ่อนไว้ เลือกตัวเลือกหรือเขียนคำตอบใหม่แล้วตรวจคะแนนทันที ตอบถูก <b>สองครั้งติดต่อกัน</b> ก็จะจบการศึกษาออกจากรายการ", "wrong.del": "ลบ", "wrong.confirmDel": "จะลบข้อนี้ออกจากสมุดข้อผิดหรือไม่?", "wrong.deleted": "ลบออกจากสมุดข้อผิดแล้ว", "wrong.grad": "จบการศึกษา! ข้อนี้จะออกจากรายการ 🎓", "wrong.retry": "ทำอีกครั้ง", "listen.head": "🎧 ฟังแล้วพูด", "listen.play": "▶ ฟัง", "listen.replay": "↻ ฟังอีกครั้ง", "listen.stop": "■ หยุด", "listen.script": "ดูบทพูด", "listen.scriptHide": "ซ่อนบทพูด", "listen.hint": "ลองฟังเฉพาะเสียงแล้วตอบก่อน ควรดูบทพูดหลังจากตอบแล้ว", "listen.no": "เบราว์เซอร์นี้ไม่รองรับการเล่นเสียง กรุณาดูบทพูดเพื่อฝึกซ้อม", "examdate.title": "ตั้งวันสอบ", "examdate.set": "ตั้งค่า", "examdate.clear": "ล้าง", "examdate.dday": "เหลือ {0} วัน", "examdate.today": "วันนี้เลย", "examdate.pace": "แนะนำต่อวัน: {0} ข้อ", "examdate.left": "เหลือ {0} ข้อ", "examdate.past": "เลยวันสอบแล้ว — กรุณาตั้งวันสอบใหม่", "examdate.hint": "ตั้งวันสอบแล้วจะบอกว่าแต่ละวันควรทำกี่ข้อ", "result.mcScore": "ปรนัย", "result.mcOf": "{0} / 65 คะแนน", "result.estTotal": "คะแนนรวมโดยประมาณ (รวมประเมินตนเอง)", "result.estOf": "{0} / 100", "result.ungradedN": "ยังไม่ประเมิน {0} ข้อ — ประเมินแล้วจึงจะได้คะแนนรวม", "result.mcOnly": "เฉพาะปรนัย {0} / 65", "stats.practiceCat": "ฝึกเฉพาะหมวดนี้", "practice.weak": "เน้นจุดอ่อน", "practice.weakSub": "หมวดที่ผิดบ่อยจะออกบ่อยขึ้น", "oral.recite": "กรุณาปิดคำตอบตัวอย่างแล้วลองพูดตอบออกเสียงก่อน", "oral.reveal": "ดูคำตอบตัวอย่าง", "oral.hideModel": "ซ่อนคำตอบตัวอย่าง", "oral.selfHead": "ประเมินตนเอง", "oral.good": "ดี", "oral.mid": "พอใช้", "oral.poor": "ยังไม่ดี", "oral.saved": "บันทึกแล้ว", "wongoji.title": "วิธีเขียนบนกระดาษคำตอบแบบช่อง (สอบจริงเขียนบนกระดาษแบบช่อง)", "wongoji.body": "<ul><li>① เขียนอักษรเกาหลี 1 ตัวต่อ 1 ช่อง</li><li>② ตัวเลขตั้งแต่ 2 หลักขึ้นไปและตัวอักษรพิมพ์เล็กเขียน 2 ตัวต่อ 1 ช่อง ส่วนตัวเลข 1 หลักและตัวพิมพ์ใหญ่เขียน 1 ตัวต่อ 1 ช่อง</li><li>③ ต้นเรื่องและย่อหน้าใหม่ให้เว้นช่องแรกไว้ แล้วเริ่มเขียนจากช่องที่สอง</li><li>④ ตั้งแต่บรรทัดที่สองเป็นต้นไป ให้เขียนเต็มตั้งแต่ช่องแรกของบรรทัด โดยไม่ต้องเว้นวรรค</li><li>⑤ หลังเครื่องหมายจุลภาค(,)และมหัพภาค(.)ไม่ต้องเว้นช่อง ส่วนหลังเครื่องหมายคำถาม(?)และอัศเจรีย์(!)ให้เว้น 1 ช่อง</li><li>⑥ ไม่เขียนเครื่องหมายวรรคตอนในช่องแรกของบรรทัด แต่ให้เขียนรวมไว้ในช่องสุดท้ายของบรรทัดก่อนหน้า</li><li>⑦ คำว่า '수 있다/없다' (สามารถ/ไม่สามารถ), '것 같다' (ดูเหมือนว่า), ตัวเลขภาษาเกาหลีกับคำลักษณนาม (เช่น '세 명') ฯลฯ ให้เว้นวรรค</li></ul>", "result.paperScore": "ภาคข้อเขียน (ปรนัย+เขียน)", "result.paperOf": "{0} / {1} คะแนน", "result.wFrac": "ตอบถูก {1} ข้อ จากเขียน {0} ข้อ", "sg.noteAuto": "การเขียนตรวจคะแนนอัตโนมัติจากเนื้อหาคำตอบแล้ว", "sg.headOverride": "ประเมินใหม่ด้วยตนเอง", "bd.autoTag": "อัตโนมัติ", "auto.ok": "ตอบถูก ✅", "auto.mid": "ไวยากรณ์ถูกแต่สำนวนยังไม่ดี △", "auto.no": "ตอบผิด ❌", "auto.empty": "ไม่มีคำตอบที่เขียนไว้ ❌", "auto.task": "การทำตามโจทย์ (①②③④ ข้อละ 2.5 คะแนน)", "auto.len": "ความยาว", "auto.style": "ระดับภาษา", "result.oralFloor": "พูดต่ำกว่า 3 คะแนน", "auto.checkHead": "รายการตรวจสอบ (ไม่คิดเป็นคะแนน)", "auto.title": "ชื่อเรื่อง", "auto.flow": "การเชื่อมประโยค", "auto.w.over": "เกิน 200 ช่อง", "auto.w.short": "สั้นไปเล็กน้อย", "auto.w.mixed": "ใช้ระดับภาษาปนกัน", "auto.w.titled": "ไม่ต้องเขียนชื่อเรื่อง", "auto.capped": "ความยาวไม่พอ จึงจำกัดคะแนนไว้ ด้วยความยาวเท่านี้ไม่สามารถเขียนครบทั้งสี่ประเด็นได้", "auto.noteNat": "※ คะแนนอย่างเป็นทางการคือ <b>ข้อเขียน 10 คะแนน = 4 ข้อ × 2.5 คะแนน</b> (กระทรวงยุติธรรม · มูลนิธิการย้ายถิ่นเกาหลีเผยแพร่) ส่วนเกณฑ์การตรวจโดยละเอียดภายในนั้น <b>ไม่เปิดเผยตามกฎหมาย</b> คะแนนตรงนี้ดูเพียงว่า <b>ได้เขียนถึง</b> ทั้งสี่ประเด็นหรือไม่ เป็นค่าประมาณสำหรับฝึกซ้อม <b>ไม่ได้ตรวจความถูกต้องของคำศัพท์·ไวยากรณ์และความลึกของเนื้อหา</b> การสอบจริงกรรมการคุมสอบจะอ่านและตรวจเอง", "auto.notePre": "※ ข้อเขียนตอบสั้นของการประเมินเบื้องต้นจริงคือข้อละ 1.5 คะแนน และไม่มีการเปิดเผยว่ามีคะแนนบางส่วนหรือไม่ เครื่องหมาย △ เป็นเพียงสัญลักษณ์สำหรับการฝึกซ้อม", "auto.w.choppy": "ประโยคน้อยเกินไป", "auto.overNote": "เกิน 200 ช่องแล้ว ข้อสอบจริงมีกระดาษช่อง 200 ช่องเพียงแผ่นเดียว ส่วนที่เกินจึงไม่มีที่ให้เขียน ที่นี่ก็ตรวจเพียงถึงช่องที่ 200 เท่านั้น", "style.formal": "รูป -seumnida", "style.polite": "รูป -haeyo", "style.plain": "ภาษาเขียน", "style.casual": "ภาษาไม่สุภาพ", "auto.w.banmal": "ไม่ใช้ภาษาไม่สุภาพในข้อสอบ", "count.sent": "{0} ประโยค", "credit.html": "<span class=\"cred-mission\">ฝึกทำข้อสอบประเมินรวม·ประเมินเบื้องต้น (KIIP)</span><span class=\"cred-links\">ไม่ใช่ข้อสอบทางการของกระทรวงยุติธรรมหรือมูลนิธิการย้ายถิ่นเกาหลี แต่เป็นเอกสารฝึกซ้อมที่จัดทำโดยบุคคล</span>", "diff.all": "ทั้งหมด", "diff.hard": "แบบประโยค", "diff.easy": "แบบคำ", "diff.hint": "ทำเฉพาะข้อที่ตัวเลือกทั้ง 4 เป็นประโยคเต็ม ข้อสอบจริงในตำราเป็นแบบนี้", "diff.hintEasy": "ทำเฉพาะข้อพื้นฐานที่ตัวเลือกเป็นคำสั้น", "member.joinQ": "ยังไม่ได้เป็นสมาชิกใช่ไหม", "member.joinD": "ส่งอีเมลมาที่อยู่ด้านล่าง แล้วจะแนะนำให้", "member.joinCopy": "คัดลอก", "member.joinCopied": "คัดลอกแล้ว", "intro.title": "การฝึกที่ปรับตามข้อสอบจริง", "intro.counts": "{0} · ปรนัย {1} · เขียน {2} · พูด {3}", "intro.p1": "สัดส่วนหมวดของข้อสอบจำลองปรับตาม<b>ข้อสอบตัวอย่างที่กระทรวงยุติธรรมเผยแพร่</b>", "intro.p2": "ชุดแปลงสัญชาติมี<b>ข้อสอบเฉพาะแปลงสัญชาติ 10 ข้อ</b>ตามตารางแทนที่ของตำรา", "intro.p3": "จับเวลา<b>เท่ากับข้อสอบจริง</b> ข้อที่ผิดจะถูกเก็บในสมุดข้อผิดอัตโนมัติ", "intro.p4": "ทุกข้อมีคำแปล <b>จีน · เวียดนาม · ไทย</b> กำกับ", "trial.try": "ทดลองทำฟรีหนึ่งชุด", "trial.done": "ใช้สิทธิ์ทดลองฟรีของการสอบนี้หมดแล้ว", "trial.loading": "กำลังโหลดข้อสอบทดลอง…", "trial.endHead": "จบการทดลองใช้ฟรีแล้ว", "trial.endScore": "ปรนัยถูก {1} / {2} · {0} คะแนน", "trial.endWrong": "ข้อที่ผิด {0} ข้อถูกเก็บไว้ในสมุดข้อผิดแล้ว", "trial.b1": "เมื่อเป็นสมาชิกจะมีข้อสอบอีก {0} ข้อ", "trial.b2": "ทำข้อสอบจำลองได้ไม่จำกัดจำนวนครั้ง", "trial.b3": "สมุดข้อผิดให้ทำซ้ำจนกว่าจะถูก", "trial.b4": "มีชุดข้อสอบจำลองจากตำราอีกสามชุด", "member.trial_done": "ใช้สิทธิ์ทดลองฟรีของการสอบนี้หมดแล้ว\\nเป็นสมาชิกเพื่อทำต่อได้", "member.price": "20,000 วอน · ใช้ได้ตลอดไป", "trial.b5": "เลือกทำเฉพาะข้อยากที่ตัวเลือกเป็นประโยคเต็มได้", "intro.p2perm": "ชุดถิ่นที่อยู่ถาวร<b>ตัดข้อสอบเฉพาะแปลงสัญชาติออก</b> จึงไม่ต้องท่องสิ่งที่ไม่ออกสอบ", "member.priceNum": "20,000", "member.priceUnit": "원", "member.priceNote": "จ่ายครั้งเดียว · ใช้ได้ตลอดไป", "diff.long": "บทอ่านยาว", "diff.hintLong": "ทำเฉพาะข้อที่บทอ่านยาวเกิน 200 ตัวอักษร ข้อพวกนี้กินเวลามากที่สุดในการสอบจริง", "qspeak.play": "🔊 ฟัง", "qspeak.replay": "↻ ฟังอีกครั้ง", "qspeak.stop": "■ หยุด", "tts.open": "🔊 ตั้งค่าเสียง", "tts.close": "🔊 ปิดการตั้งค่าเสียง", "tts.speed": "ความเร็วในการอ่าน", "tts.slow": "ช้า", "tts.mid": "ปกติ", "tts.fast": "เร็ว", "tts.voice": "เสียง", "tts.test": "▶ ลองฟัง", "tts.found": "เสียงภาษาเกาหลีที่ใช้ได้บนเครื่องนี้: {0} เสียง", "tts.none": "เครื่องนี้ไม่มีเสียงภาษาเกาหลี", "tts.iosNote": "เสียงที่อ่านคือเสียงที่ติดตั้งอยู่ในเครื่องของคุณ <b>เบราว์เซอร์บน iPhone/iPad รวมถึง Safari บน Mac</b> ใช้ได้เฉพาะเสียงที่ติดตั้งมาแต่แรก เข้าไม่ถึงเสียงภาษาเกาหลีคุณภาพสูงที่คุณดาวน์โหลดใน «การตั้งค่า» นี่เป็นข้อจำกัดของแกนเบราว์เซอร์ของ Apple แอปแก้ไม่ได้ <b>บน Mac ให้เปลี่ยนไปใช้ Chrome จะใช้เสียงที่ดาวน์โหลดได้</b><br><br><b>บน iPhone วิธีฟังด้วยเสียงที่ดี:</b> ไปที่ การตั้งค่า → การช่วยการเข้าถึง → อ่านและพูด แล้วเปิด «อ่านออกเสียงสิ่งที่เลือก» จากนั้นแตะค้างที่ข้อความภาษาเกาหลีของโจทย์เพื่อเลือก แล้วแตะ «อ่านออกเสียง» วิธีนี้ใช้ตัวอ่านของระบบ จึงใช้เสียงที่คุณดาวน์โหลดไว้ ถ้ายังไม่เปิดสวิตช์นั้น เมนูแตะค้างจะไม่มี «อ่านออกเสียง»<br><br><b>อย่าใช้วิธีนี้กับข้อฟังแล้วพูด</b> — ข้อแบบนั้นตั้งใจซ่อนบทไว้ ถ้าเปิดบทออกมาเพื่อฟังเสียงที่ดี การฝึกฟังจะกลายเป็นการฝึกอ่าน ข้อแบบนั้นให้ใช้ 🔊 ด้านบน"};
CAT_TR.vi = {"한국어": "Tiếng Hàn", "사회": "Xã hội", "문화": "Văn hóa", "정치": "Chính trị", "경제": "Kinh tế", "교육": "Giáo dục", "법": "Pháp luật", "역사": "Lịch sử", "지리": "Địa lý", "작문": "Viết văn", "구술": "Vấn đáp", "어휘": "Từ vựng", "문법": "Ngữ pháp", "읽기·이해": "Đọc · hiểu", "대화": "Hội thoại", "한국문화": "Văn hóa Hàn Quốc", "한국사회": "Xã hội Hàn Quốc"};
CAT_TR.th = {"한국어": "ภาษาเกาหลี", "사회": "สังคม", "문화": "วัฒนธรรม", "정치": "การเมือง", "경제": "เศรษฐกิจ", "교육": "การศึกษา", "법": "กฎหมาย", "역사": "ประวัติศาสตร์", "지리": "ภูมิศาสตร์", "작문": "การเขียน", "구술": "การพูด", "어휘": "คำศัพท์", "문법": "ไวยากรณ์", "읽기·이해": "การอ่าน·ความเข้าใจ", "대화": "บทสนทนา", "한국문화": "วัฒนธรรมเกาหลี", "한국사회": "สังคมเกาหลี"};
T2.vi = {"귀화 종합평가": "Đánh giá tổng hợp nhập tịch", "사회통합프로그램 (KIIP)": "Chương trình Hội nhập xã hội (KIIP)", "귀화용 종합평가": "Đánh giá tổng hợp dùng cho nhập tịch", "필기시험 모의고사": "Thi thử phần thi viết", "실제 시험처럼 풀기 (객관식+작문+구술)": "Làm bài như thi thật (trắc nghiệm + viết + vấn đáp)", "9개 영역별로 풀기": "Luyện theo 9 lĩnh vực", "귀화용 종합평가는 <b>객관식 36문항(65점) + 작문형(10점) + 구술(25점) = 100점</b>, <b>60점 이상이면 합격</b>입니다.": "Đánh giá tổng hợp dùng cho nhập tịch gồm <b>trắc nghiệm 36 câu (65 điểm) + tự luận viết (10 điểm) + vấn đáp (25 điểm) = 100 điểm</b>, <b>đạt 60 điểm trở lên là đậu</b>.", "이 모의고사는 <b>필기(객관식+작문)를 60분 안에</b> 풀고, 이어서 <b>구술 문항</b>까지 연습합니다.": "Bài thi thử này làm <b>phần viết (trắc nghiệm + tự luận) trong 60 phút</b>, sau đó luyện tiếp <b>phần vấn đáp</b>.", "객관식은 ①②③④ 중 하나를 고르고, 작문은 <b>4문제가 통합된 1문제</b>를 <b>200자 원고지 1장 이내</b>로 작성합니다.": "Trắc nghiệm chọn một trong ①②③④; phần tự luận là <b>1 đề gộp từ 4 câu</b>, viết trong <b>1 tờ giấy ô 200 chữ</b>.", "객관식과 작문은 자동으로 채점됩니다. 구술만 모범답안을 보고 직접 점수를 매깁니다.": "Trắc nghiệm và phần viết được chấm tự động. Chỉ phần vấn đáp bạn tự cho điểm bằng đáp án mẫu.", "실제 시험의 구술은 별도 10분 세션(<b>5문항×5점</b>)입니다. 사회통합프로그램 <b>5단계 전 과정(기본+심화) 이수</b> + 합격 시 <b>귀화 면접심사가 면제</b>됩니다.": "Phần vấn đáp ở kỳ thi thật là một phiên riêng 10 phút (<b>5 câu × 5 điểm</b>). Khi <b>hoàn thành toàn bộ giai đoạn 5 (cơ bản + chuyên sâu)</b> của Chương trình Hội nhập xã hội và thi đậu, bạn <b>được miễn phỏng vấn nhập tịch</b>.", "귀화허가 신청자는 <b>신청일로부터 1년 이내 재응시 2회</b>(최초 포함 총 3회)까지 가능하며, <b>3회 모두 불합격하면 귀화신청이 불허</b>됩니다.": "Người xin phép nhập tịch có thể <b>thi lại tối đa 2 lần trong vòng 1 năm kể từ ngày nộp đơn</b> (tổng cộng 3 lần kể cả lần đầu); nếu <b>trượt cả 3 lần, đơn xin nhập tịch sẽ không được chấp thuận</b>.", "TOPIK 급수가 있으면 사전평가 없이 단계 배정이 가능합니다(<b>1급→2단계, 2급→3단계, 3급→4단계, 4급 이상→5단계</b>). 배정 단계는 <b>2년간 유효</b>하며, 사전평가에 재응시하면 이전 교육 이수 기록이 무효가 됩니다.": "Nếu có chứng chỉ TOPIK, bạn có thể được xếp giai đoạn mà không cần thi đánh giá đầu vào (<b>cấp 1→giai đoạn 2, cấp 2→giai đoạn 3, cấp 3→giai đoạn 4, cấp 4 trở lên→giai đoạn 5</b>). Giai đoạn được xếp có <b>hiệu lực 2 năm</b>; nếu thi lại đánh giá đầu vào, hồ sơ học tập trước đó sẽ bị hủy.", "영주 종합평가": "Đánh giá tổng hợp định cư", "영주용 종합평가": "Đánh giá tổng hợp dùng cho định cư", "영주용 종합평가는 <b>객관식 36문항(65점) + 작문형(10점) + 구술(25점) = 100점</b>, <b>60점 이상이면 합격</b>입니다.": "Đánh giá tổng hợp dùng cho định cư gồm <b>trắc nghiệm 36 câu (65 điểm) + tự luận viết (10 điểm) + vấn đáp (25 điểm) = 100 điểm</b>, <b>đạt 60 điểm trở lên là đậu</b>.", "응시 자격: 사회통합프로그램 <b>5단계 기본과정 수료</b>, 또는 <b>사전평가 85점 이상 득점 후 2년 이내</b>. 영주용은 <b>지필(PBT)로만</b> 시행됩니다.": "Điều kiện dự thi: <b>hoàn thành khóa cơ bản giai đoạn 5</b> của Chương trình Hội nhập xã hội, hoặc <b>trong vòng 2 năm sau khi đạt từ 85 điểm trở lên ở đánh giá đầu vào</b>. Bài thi định cư <b>chỉ thi trên giấy (PBT)</b>.", "사회통합 사전평가": "Đánh giá đầu vào Hội nhập xã hội", "사회통합프로그램 사전평가": "Đánh giá đầu vào Chương trình Hội nhập xã hội", "단계 배정 모의평가": "Đánh giá thử để xếp giai đoạn", "어휘·문법·읽기·대화·문화·사회": "Từ vựng · ngữ pháp · đọc · hội thoại · văn hóa · xã hội", "사회통합프로그램 <b>사전평가</b>는 합격·불합격 시험이 아니라, 점수에 따라 <b>0~5단계</b>를 배정하는 레벨 평가입니다.": "<b>Đánh giá đầu vào</b> của Chương trình Hội nhập xã hội không phải kỳ thi đậu · rớt, mà là bài đánh giá phân cấp để xếp <b>giai đoạn 0~5</b> theo điểm số.", "실제 시험은 <b>필기 50문항(60분, 75점)</b> + <b>구술 5문항(10분, 25점)</b> = 100점입니다. 이 모의평가는 필기(객관식+작문)를 풀고 이어서 구술을 연습합니다.": "Kỳ thi thật gồm <b>phần viết 50 câu (60 phút, 75 điểm)</b> + <b>vấn đáp 5 câu (10 phút, 25 điểm)</b> = 100 điểm. Bài đánh giá thử này làm phần viết (trắc nghiệm + tự luận) rồi luyện tiếp phần vấn đáp.", "객관식은 ①②③④ 중 하나를 고르고, 작문은 빈칸에 알맞은 표현을 짧게 씁니다.": "Trắc nghiệm chọn một trong ①②③④, phần viết điền ngắn gọn cách diễn đạt thích hợp vào chỗ trống.", "객관식과 작문은 자동으로 채점되어 <b>예상 배정 단계</b>를 알려줍니다. 구술만 모범답안을 보고 직접 점수를 매깁니다.": "Trắc nghiệm và phần viết được chấm tự động và cho biết <b>giai đoạn xếp lớp dự kiến</b>. Chỉ phần vấn đáp bạn tự cho điểm bằng đáp án mẫu.", "실제로는 <b>구술 점수가 3점 미만이면 0단계</b>로 배정됩니다. 정확한 단계는 시험 당일 점수로 정해지며, 표시되는 단계는 <b>연습용 참고치</b>입니다.": "Trên thực tế, <b>nếu điểm vấn đáp dưới 3 điểm thì xếp giai đoạn 0</b>. Giai đoạn chính xác được quyết định theo điểm trong ngày thi, giai đoạn hiển thị chỉ là <b>giá trị tham khảo khi luyện tập</b>.", "5단계 · 한국사회이해": "Giai đoạn 5 · Hiểu biết xã hội Hàn Quốc", "81~100점": "81~100 điểm", "4단계 · 중급2": "Giai đoạn 4 · Trung cấp 2", "61~80점": "61~80 điểm", "3단계 · 중급1": "Giai đoạn 3 · Trung cấp 1", "41~60점": "41~60 điểm", "2단계 · 초급2": "Giai đoạn 2 · Sơ cấp 2", "21~40점": "21~40 điểm", "1단계 · 초급1": "Giai đoạn 1 · Sơ cấp 1", "3~20점": "3~20 điểm", "0단계 · 한국어기초": "Giai đoạn 0 · Tiếng Hàn cơ bản", "구술 3점 미만": "Vấn đáp dưới 3 điểm"};
T2.th = {"귀화 종합평가": "การประเมินรวมแปลงสัญชาติ", "사회통합프로그램 (KIIP)": "โครงการบูรณาการสังคม (KIIP)", "귀화용 종합평가": "การประเมินรวมเพื่อแปลงสัญชาติ", "필기시험 모의고사": "ข้อสอบจำลองภาคข้อเขียน", "실제 시험처럼 풀기 (객관식+작문+구술)": "ทำเหมือนสอบจริง (ปรนัย+เขียน+พูด)", "9개 영역별로 풀기": "ฝึกตาม 9 หมวด", "귀화용 종합평가는 <b>객관식 36문항(65점) + 작문형(10점) + 구술(25점) = 100점</b>, <b>60점 이상이면 합격</b>입니다.": "การประเมินรวมเพื่อแปลงสัญชาติคือ <b>ปรนัย 36 ข้อ (65 คะแนน) + เขียน (10 คะแนน) + พูด (25 คะแนน) = 100 คะแนน</b>, <b>ได้ 60 คะแนนขึ้นไปถือว่าผ่าน</b>", "이 모의고사는 <b>필기(객관식+작문)를 60분 안에</b> 풀고, 이어서 <b>구술 문항</b>까지 연습합니다.": "ข้อสอบจำลองนี้ให้ทำ <b>ภาคข้อเขียน (ปรนัย+เขียน) ภายใน 60 นาที</b> แล้วฝึก <b>ข้อสอบพูด</b> ต่อ", "객관식은 ①②③④ 중 하나를 고르고, 작문은 <b>4문제가 통합된 1문제</b>를 <b>200자 원고지 1장 이내</b>로 작성합니다.": "ปรนัยให้เลือกหนึ่งข้อจาก ①②③④ ส่วนการเขียนเป็น<b>ข้อสอบ 1 ข้อที่รวมมาจาก 4 คำถาม</b> เขียนภายใน<b>กระดาษคำตอบแบบช่อง 200 ตัวอักษร 1 แผ่น</b>", "객관식과 작문은 자동으로 채점됩니다. 구술만 모범답안을 보고 직접 점수를 매깁니다.": "ปรนัยและการเขียนตรวจคะแนนอัตโนมัติ มีเพียงการพูดที่ต้องให้คะแนนเองจากคำตอบตัวอย่าง", "실제 시험의 구술은 별도 10분 세션(<b>5문항×5점</b>)입니다. 사회통합프로그램 <b>5단계 전 과정(기본+심화) 이수</b> + 합격 시 <b>귀화 면접심사가 면제</b>됩니다.": "การพูดในสอบจริงเป็นช่วงแยกต่างหาก 10 นาที (<b>5 ข้อ × 5 คะแนน</b>) เมื่อเรียนจบ<b>หลักสูตรระดับ 5 ทั้งหมด (พื้นฐาน+เชิงลึก)</b>ของโครงการบูรณาการสังคมและสอบผ่าน จะ<b>ได้รับการยกเว้นการสัมภาษณ์แปลงสัญชาติ</b>", "귀화허가 신청자는 <b>신청일로부터 1년 이내 재응시 2회</b>(최초 포함 총 3회)까지 가능하며, <b>3회 모두 불합격하면 귀화신청이 불허</b>됩니다.": "ผู้ยื่นขอแปลงสัญชาติสามารถ<b>สอบใหม่ได้ไม่เกิน 2 ครั้งภายใน 1 ปีนับจากวันยื่นคำขอ</b> (รวมครั้งแรกทั้งหมด 3 ครั้ง) หาก<b>ไม่ผ่านทั้ง 3 ครั้ง คำขอแปลงสัญชาติจะไม่ได้รับอนุมัติ</b>", "TOPIK 급수가 있으면 사전평가 없이 단계 배정이 가능합니다(<b>1급→2단계, 2급→3단계, 3급→4단계, 4급 이상→5단계</b>). 배정 단계는 <b>2년간 유효</b>하며, 사전평가에 재응시하면 이전 교육 이수 기록이 무효가 됩니다.": "หากมีระดับ TOPIK สามารถจัดระดับได้โดยไม่ต้องสอบประเมินเบื้องต้น (<b>ระดับ1→ขั้น2, ระดับ2→ขั้น3, ระดับ3→ขั้น4, ระดับ4ขึ้นไป→ขั้น5</b>) ระดับที่จัดมีผล <b>2 ปี</b> และหากสอบประเมินเบื้องต้นใหม่ ประวัติการเรียนก่อนหน้าจะถือเป็นโมฆะ", "영주 종합평가": "การประเมินรวมถิ่นที่อยู่ถาวร", "영주용 종합평가": "การประเมินรวมเพื่อถิ่นที่อยู่ถาวร", "영주용 종합평가는 <b>객관식 36문항(65점) + 작문형(10점) + 구술(25점) = 100점</b>, <b>60점 이상이면 합격</b>입니다.": "การประเมินรวมเพื่อถิ่นที่อยู่ถาวรคือ <b>ปรนัย 36 ข้อ (65 คะแนน) + เขียน (10 คะแนน) + พูด (25 คะแนน) = 100 คะแนน</b>, <b>ได้ 60 คะแนนขึ้นไปถือว่าผ่าน</b>", "응시 자격: 사회통합프로그램 <b>5단계 기본과정 수료</b>, 또는 <b>사전평가 85점 이상 득점 후 2년 이내</b>. 영주용은 <b>지필(PBT)로만</b> 시행됩니다.": "คุณสมบัติผู้สอบ: จบ<b>หลักสูตรพื้นฐานระดับ 5</b> ของโครงการบูรณาการสังคม หรืออยู่ภายใน <b>2 ปีหลังได้คะแนนประเมินเบื้องต้นตั้งแต่ 85 คะแนนขึ้นไป</b> แบบถิ่นที่อยู่ถาวรจัดสอบ <b>ด้วยกระดาษ-ปากกา (PBT) เท่านั้น</b>", "사회통합 사전평가": "การประเมินเบื้องต้นบูรณาการสังคม", "사회통합프로그램 사전평가": "การประเมินเบื้องต้นโครงการบูรณาการสังคม", "단계 배정 모의평가": "การประเมินจำลองเพื่อจัดระดับ", "어휘·문법·읽기·대화·문화·사회": "คำศัพท์·ไวยากรณ์·การอ่าน·บทสนทนา·วัฒนธรรม·สังคม", "사회통합프로그램 <b>사전평가</b>는 합격·불합격 시험이 아니라, 점수에 따라 <b>0~5단계</b>를 배정하는 레벨 평가입니다.": "<b>การประเมินเบื้องต้น</b> ของโครงการบูรณาการสังคมไม่ใช่การสอบผ่าน·ไม่ผ่าน แต่เป็นการประเมินระดับที่จัด <b>ระดับ 0~5</b> ตามคะแนน", "실제 시험은 <b>필기 50문항(60분, 75점)</b> + <b>구술 5문항(10분, 25점)</b> = 100점입니다. 이 모의평가는 필기(객관식+작문)를 풀고 이어서 구술을 연습합니다.": "สอบจริงคือ <b>ข้อเขียน 50 ข้อ (60 นาที, 75 คะแนน)</b> + <b>พูด 5 ข้อ (10 นาที, 25 คะแนน)</b> = 100 คะแนน การประเมินจำลองนี้ให้ทำภาคข้อเขียน (ปรนัย+เขียน) แล้วฝึกพูดต่อ", "객관식은 ①②③④ 중 하나를 고르고, 작문은 빈칸에 알맞은 표현을 짧게 씁니다.": "ปรนัยให้เลือกหนึ่งข้อจาก ①②③④ ส่วนการเขียนให้เติมคำที่เหมาะสมลงในช่องว่างสั้นๆ", "객관식과 작문은 자동으로 채점되어 <b>예상 배정 단계</b>를 알려줍니다. 구술만 모범답안을 보고 직접 점수를 매깁니다.": "ปรนัยและการเขียนตรวจคะแนนอัตโนมัติ และบอก <b>ระดับที่คาดว่าจะได้รับการจัด</b> มีเพียงการพูดที่ต้องให้คะแนนเองจากคำตอบตัวอย่าง", "실제로는 <b>구술 점수가 3점 미만이면 0단계</b>로 배정됩니다. 정확한 단계는 시험 당일 점수로 정해지며, 표시되는 단계는 <b>연습용 참고치</b>입니다.": "ในความเป็นจริง <b>หากคะแนนพูดต่ำกว่า 3 คะแนนจะถูกจัดเป็นระดับ 0</b> ระดับที่แน่นอนกำหนดจากคะแนนในวันสอบ ส่วนระดับที่แสดงเป็น <b>ค่าอ้างอิงสำหรับฝึกซ้อม</b>", "5단계 · 한국사회이해": "ระดับ 5 · ความเข้าใจสังคมเกาหลี", "81~100점": "81~100 คะแนน", "4단계 · 중급2": "ระดับ 4 · กลาง 2", "61~80점": "61~80 คะแนน", "3단계 · 중급1": "ระดับ 3 · กลาง 1", "41~60점": "41~60 คะแนน", "2단계 · 초급2": "ระดับ 2 · ต้น 2", "21~40점": "21~40 คะแนน", "1단계 · 초급1": "ระดับ 1 · ต้น 1", "3~20점": "3~20 คะแนน", "0단계 · 한국어기초": "ระดับ 0 · ภาษาเกาหลีพื้นฐาน", "구술 3점 미만": "พูดต่ำกว่า 3 คะแนน"};
Object.assign(I18N.ko, {
  'sheet.writing': '작문', 'sheet.oral': '구술',
  'confirm.submitN': '아직 답하지 않은 문항이 {0}개 있습니다. 지금 제출하고 채점할까요?',
  'sheet.mark': '{0}번 문항, {1}번 보기 고르기',
  'quiz.full': '전체화면', 'quiz.fullOff': '전체화면 끄기',
  'member.loginShort': '회원 로그인',
  'member.title': '회원 전용 콘텐츠입니다.',
  'member.desc': '회원 로그인 후 이용할 수 있습니다.',
  'member.email': '이메일',
  'member.send': '인증번호 받기',
  'member.otp': '인증번호',
  'member.login': '로그인',
  'member.logout': '로그아웃',
  'member.sent': '이메일로 인증번호를 보냈습니다.',
  'member.badOtp': '인증번호가 올바르지 않습니다.',
  'member.notMember': '등록된 회원이 아닙니다.\n결제 후 이용할 수 있습니다.',
  "member.joinQ": "아직 회원이 아니신가요?",
  "member.joinD": "아래 메일로 연락 주시면 안내해 드립니다.",
  "member.joinCopy": "복사",
  "member.joinCopied": "복사했습니다",
  "member.priceNum": "20,000", "member.priceUnit": "원",
  "member.priceNote": "한 번 결제 · 기간 제한 없음",
  "intro.title": "실제 시험지를 세어서 맞춘 연습",
  "intro.counts": "{0} · 객관식 {1} · 작문 {2} · 구술 {3}",
  "intro.p1": "모의고사 영역 구성을 <b>법무부 공개 견본</b>을 직접 세어 맞췄습니다.",
  "intro.p2": "귀화용은 교재의 교체표대로 <b>귀화 전용 문항이 10개</b> 들어갑니다.",
  "intro.p2perm": "영주용은 <b>귀화 전용 문항을 빼고</b> 출제됩니다. 안 나오는 것을 외우지 않아도 됩니다.",
  "intro.p3": "실제 시험과 <b>같은 시간</b>으로 재고, 틀린 문제는 오답 노트에 담깁니다.",
  "intro.p4": "문제마다 <b>중국어 · 베트남어 · 태국어</b> 뜻이 함께 나옵니다.",
  "trial.try": "무료로 한 세트 풀어 보기",
  "trial.done": "이 시험의 무료 체험은 다 쓰셨습니다",
  "trial.loading": "체험 문제를 불러오는 중…",
  "trial.endHead": "무료 체험을 끝내셨습니다.",
  "trial.endScore": "객관식 {1} / {2} 정답 · {0}점",
  "trial.endWrong": "틀린 문제 {0}개를 오답 노트에 담아 두었습니다.",
  "trial.b1": "회원이 되시면 문제 {0}개를 더 푸실 수 있습니다.",
  "trial.b2": "모의고사를 횟수 제한 없이 보실 수 있습니다.",
  "trial.b3": "오답 노트에서 틀린 문제를 맞힐 때까지 다시 푸실 수 있습니다.",
  "trial.b4": "교재에서 뽑은 실전 모의고사 세 세트가 따로 있습니다.",
  "trial.b5": "선택지가 문장인 어려운 문항만 골라 푸실 수 있습니다.",
  "member.trial_done": "이 시험의 무료 체험은 다 쓰셨습니다.\\n회원이 되시면 이어서 하실 수 있습니다.",
  'member.inactive': '현재 이용할 수 없는 계정입니다.\n관리자에게 문의해 주세요.',
  'member.network': '네트워크 오류가 발생했습니다.\n다시 시도해 주세요.',
  'questions.missing': 'Supabase questions 테이블이 아직 없습니다.\nSQL Editor 에서 questions 테이블과 RLS SQL을 실행해 주세요.',
  'questions.empty': 'Supabase questions 테이블에 문항이 없습니다.\n문항 가져오기 스크립트를 실행해 주세요.',
  'questions.permission': 'Supabase questions 읽기 권한 또는 RLS 설정을 확인해 주세요.',
  'questions.loadFail': '문항을 불러오지 못했습니다.\nConsole 의 Supabase 오류를 확인해 주세요.',
  'member.config': '회원 시스템 설정이 필요합니다.',
  'member.emailReq': '이메일을 입력해 주세요.',
  'member.otpReq': '인증번호를 입력해 주세요.',
  'member.loading': '회원 정보를 확인하는 중입니다.',
  'member.ready': '회원 확인 완료',
  'sync.publicReady': '공개 목차 준비 완료 · 총 {0}문항',
  'sync.memberReady': '{0} · {1}문항 준비 완료',
  'sg.noAuto': '⚠ 이 문항은 자동채점 자료가 없습니다. 모범답안과 견주어 아래에서 직접 매겨 주세요.',
  'sg.oSelf': '구술은 말로 답하는 문항이라 자동으로 채점할 수 없습니다. 모범답안을 보고 직접 점수를 매겨 주세요.',
  'sg.fix': '자동 채점이 맞지 않으면 직접 고치기',
});
Object.assign(I18N.zh, {
  'sheet.writing': '写作', 'sheet.oral': '口试',
  'confirm.submitN': '还有 {0} 道题没有作答。现在就提交并评分吗？',
  'sheet.mark': '第{0}题，选第{1}项',
  'quiz.full': '全屏', 'quiz.fullOff': '退出全屏',
  'member.loginShort': '会员登录',
  'member.title': '会员专用内容。',
  'member.desc': '会员登录后可以使用。',
  'member.email': '邮箱',
  'member.send': '获取验证码',
  'member.otp': '验证码',
  'member.login': '登录',
  'member.logout': '退出登录',
  'member.sent': '验证码已发送到邮箱。',
  'member.badOtp': '验证码不正确。',
  'member.notMember': '不是已登记会员。\n付款后可以使用。',
  "member.joinQ": "还不是会员？",
  "member.joinD": "发邮件到下面的地址，我来给你开通。",
  "member.joinCopy": "复制",
  "member.joinCopied": "已复制",
  "member.priceNum": "20,000", "member.priceUnit": "원",
  "member.priceNote": "一次付费 · 永久有效",
  "intro.title": "照着真实考卷一题题对出来的练习",
  "intro.counts": "{0} · 选择题 {1} · 作文 {2} · 口试 {3}",
  "intro.p1": "模拟考试的领域构成，是<b>数法务部公开样卷</b>一题题对出来的。",
  "intro.p2": "归化卷按教材的替换表，固定含 <b>10 道归化专用题</b>。",
  "intro.p2perm": "永驻卷<b>不出归化专用题</b>。不用去背考不到的内容。",
  "intro.p3": "按真考试的<b>同样时间</b>计时，答错的题自动进错题本。",
  "intro.p4": "每道题都带 <b>中文 · 越南语 · 泰语</b> 对照。",
  "trial.try": "免费试做一套",
  "trial.done": "这个考试的免费试用已用完",
  "trial.loading": "正在加载试用题…",
  "trial.endHead": "免费试用结束。",
  "trial.endScore": "选择题答对 {1} / {2} · {0} 分",
  "trial.endWrong": "答错的 {0} 道题已经记进错题本。",
  "trial.b1": "成为会员后还有 {0} 道题可以做。",
  "trial.b2": "模拟考试不限次数。",
  "trial.b3": "错题本可以反复练到做对为止。",
  "trial.b4": "另有从教材挖出的三套实战模拟卷。",
  "trial.b5": "可以只挑选项是整句的难题来练。",
  "member.trial_done": "这个考试的免费试用已经用完。\\n成为会员后可以继续。",
  'member.inactive': '当前账号无法使用。\n请联系管理员。',
  'member.network': '发生网络错误。\n请重试。',
  'questions.missing': 'Supabase questions 表还不存在。\n请在 SQL Editor 运行 questions 表和 RLS SQL。',
  'questions.empty': 'Supabase questions 表里还没有题目。\n请运行题库导入脚本。',
  'questions.permission': '请检查 Supabase questions 的 SELECT 权限或 RLS 设置。',
  'questions.loadFail': '题目读取失败。\n请查看 Console 中的 Supabase 错误。',
  'member.config': '需要设置会员系统。',
  'member.emailReq': '请输入邮箱。',
  'member.otpReq': '请输入验证码。',
  'member.loading': '正在确认会员信息。',
  'member.ready': '会员确认完成',
  'sync.publicReady': '公开目录已准备 · 共{0}题',
  'sync.memberReady': '{0} · 共{1}题 已就绪',
  'sg.noAuto': '⚠ 这道题没有自动评分的数据。请对照范文在下面自己打分。',
  'sg.oSelf': '口试是口头作答，无法自动评分。请对照范文自己打分。',
  'sg.fix': '自动评分不对？点此自己修改',
});
Object.assign(I18N.vi, {
  'sheet.writing': 'Viết', 'sheet.oral': 'Nói',
  'confirm.submitN': 'Còn {0} câu chưa trả lời. Nộp bài và chấm điểm ngay?',
  'sheet.mark': 'Câu {0}, chọn đáp án {1}',
  'quiz.full': 'Toàn màn hình', 'quiz.fullOff': 'Tắt toàn màn hình',
  'nav.title': 'Phiếu trả lời', 'nav.answered': 'Đã trả lời {0}/{1}', 'nav.question': 'Câu {0}',
  'stats.cover': 'Đã làm {0}/{1}',
  'nav.legendDone': 'Đã trả lời', 'nav.legendFlag': 'Chưa chắc', 'nav.legendTodo': 'Chưa làm',
  'quiz.flag': 'Đánh dấu chưa chắc', 'quiz.unflag': 'Bỏ đánh dấu',
  'member.loginShort': 'Đăng nhập hội viên',
  'member.title': 'Nội dung dành cho hội viên.',
  'member.desc': 'Vui lòng đăng nhập hội viên để sử dụng.',
  'member.email': 'Email',
  'member.send': 'Nhận mã xác thực',
  'member.otp': 'Mã xác thực',
  'member.login': 'Đăng nhập',
  'member.logout': 'Đăng xuất',
  'member.sent': 'Đã gửi mã xác thực qua email.',
  'member.badOtp': 'Mã xác thực không đúng.',
  'member.notMember': 'Bạn chưa phải hội viên đã đăng ký.\nVui lòng thanh toán để sử dụng.',
  'member.inactive': 'Tài khoản hiện không thể sử dụng.\nVui lòng liên hệ quản trị viên.',
  'member.network': 'Đã xảy ra lỗi mạng.\nVui lòng thử lại.',
  'questions.missing': 'Chưa có bảng Supabase questions.\nHãy chạy SQL tạo questions và RLS trong SQL Editor.',
  'questions.empty': 'Bảng Supabase questions chưa có câu hỏi.\nHãy chạy script nhập câu hỏi.',
  'questions.permission': 'Hãy kiểm tra quyền SELECT hoặc RLS của Supabase questions.',
  'questions.loadFail': 'Không tải được câu hỏi.\nHãy xem lỗi Supabase trong Console.',
  'member.config': 'Cần thiết lập hệ thống hội viên.',
  'member.emailReq': 'Vui lòng nhập email.',
  'member.otpReq': 'Vui lòng nhập mã xác thực.',
  'member.loading': 'Đang kiểm tra hội viên.',
  'member.ready': 'Đã xác nhận hội viên',
  'sync.publicReady': 'Mục lục công khai đã sẵn sàng · tổng {0} câu',
  'sync.memberReady': '{0} · {1} câu đã sẵn sàng',
  'sg.noAuto': '⚠ Câu này không có dữ liệu chấm tự động. Hãy đối chiếu bài mẫu và tự chấm ở dưới.',
  'sg.oSelf': 'Phần vấn đáp trả lời bằng lời nói nên không thể chấm tự động. Hãy xem bài mẫu và tự cho điểm.',
  'sg.fix': 'Chấm tự động chưa đúng? Tự sửa điểm',
});
Object.assign(I18N.th, {
  'sheet.writing': 'เขียน', 'sheet.oral': 'พูด',
  'confirm.submitN': 'ยังมี {0} ข้อที่ยังไม่ได้ตอบ ส่งคำตอบและตรวจเลยหรือไม่',
  'sheet.mark': 'ข้อ {0} เลือกตัวเลือกที่ {1}',
  'quiz.full': 'เต็มหน้าจอ', 'quiz.fullOff': 'ออกจากเต็มหน้าจอ',
  'nav.title': 'กระดาษคำตอบ', 'nav.answered': 'ตอบแล้ว {0}/{1}', 'nav.question': 'ข้อ {0}',
  'stats.cover': 'ทำแล้ว {0}/{1}',
  'nav.legendDone': 'ตอบแล้ว', 'nav.legendFlag': 'ไม่แน่ใจ', 'nav.legendTodo': 'ยังไม่ทำ',
  'quiz.flag': 'ทำเครื่องหมายไม่แน่ใจ', 'quiz.unflag': 'ลบเครื่องหมาย',
  'member.loginShort': 'เข้าสู่ระบบสมาชิก',
  'member.title': 'เนื้อหาสำหรับสมาชิกเท่านั้น',
  'member.desc': 'กรุณาเข้าสู่ระบบสมาชิกก่อนใช้งาน',
  'member.email': 'อีเมล',
  'member.send': 'รับรหัสยืนยัน',
  'member.otp': 'รหัสยืนยัน',
  'member.login': 'เข้าสู่ระบบ',
  'member.logout': 'ออกจากระบบ',
  'member.sent': 'ส่งรหัสยืนยันไปยังอีเมลแล้ว',
  'member.badOtp': 'รหัสยืนยันไม่ถูกต้อง',
  'member.notMember': 'ยังไม่ใช่สมาชิกที่ลงทะเบียน\nชำระเงินแล้วจึงใช้งานได้',
  'member.inactive': 'บัญชีนี้ไม่สามารถใช้งานได้ในขณะนี้\nกรุณาติดต่อผู้ดูแล',
  'member.network': 'เกิดข้อผิดพลาดเครือข่าย\nกรุณาลองอีกครั้ง',
  'questions.missing': 'ยังไม่มีตาราง Supabase questions\nกรุณารัน SQL สำหรับ questions และ RLS ใน SQL Editor',
  'questions.empty': 'ตาราง Supabase questions ยังไม่มีข้อสอบ\nกรุณารันสคริปต์นำเข้าข้อสอบ',
  'questions.permission': 'กรุณาตรวจสอบสิทธิ์ SELECT หรือ RLS ของ Supabase questions',
  'questions.loadFail': 'โหลดข้อสอบไม่สำเร็จ\nกรุณาดูข้อผิดพลาด Supabase ใน Console',
  'member.config': 'ต้องตั้งค่าระบบสมาชิก',
  'member.emailReq': 'กรุณากรอกอีเมล',
  'member.otpReq': 'กรุณากรอกรหัสยืนยัน',
  'member.loading': 'กำลังตรวจสอบสมาชิก',
  'member.ready': 'ตรวจสอบสมาชิกเสร็จแล้ว',
  'sync.publicReady': 'สารบัญสาธารณะพร้อมแล้ว · ทั้งหมด {0} ข้อ',
  'sync.memberReady': '{0} · {1} ข้อ พร้อมแล้ว',
  'sg.noAuto': '⚠ ข้อนี้ไม่มีข้อมูลสำหรับตรวจอัตโนมัติ กรุณาเทียบกับตัวอย่างแล้วให้คะแนนเองด้านล่าง',
  'sg.oSelf': 'การพูดเป็นการตอบด้วยปากเปล่าจึงตรวจอัตโนมัติไม่ได้ กรุณาดูคำตอบตัวอย่างแล้วให้คะแนนเอง',
  'sg.fix': 'ตรวจอัตโนมัติไม่ถูกต้อง? แก้คะแนนเอง',
});

// 사전평가 단답형에는 종합평가의 200자 작문 안내를 표시하지 않는다.
const SHORT_WRITING_TEXT = {
  ko: { prompt: '빈칸이나 질문에 맞는 짧은 답을 쓰세요.', banner: '【단답형】  {0} / {1}' },
  zh: { prompt: '请根据空格或问题填写简短答案，无需写200字作文。', banner: '【简答／填空题】  {0} / {1}' },
  vi: { prompt: 'Điền câu trả lời ngắn phù hợp với chỗ trống hoặc câu hỏi.', banner: '【Trả lời ngắn】  {0} / {1}' },
  th: { prompt: 'เขียนคำตอบสั้น ๆ ให้ตรงกับช่องว่างหรือคำถาม', banner: '【ตอบสั้น】  {0} / {1}' }
};
function isPreWriting(q) { return q.type === 'writing' && (q.exam === 'pre' || (!q.exam && activeExam === 'pre')); }
function writingPlaceholder(q, key) { return isPreWriting(q) ? SHORT_WRITING_TEXT[LANG].prompt : t(key); }
function writingBanner(q, done, total) {
  return isPreWriting(q) ? SHORT_WRITING_TEXT[LANG].banner.replace('{0}', done).replace('{1}', total) : t('banner.writing', done, total);
}

function t(key) {
  let s = (I18N[LANG] && I18N[LANG][key]) || I18N.ko[key] || key;
  for (let i = 1; i < arguments.length; i++) s = s.replace('{' + (i - 1) + '}', arguments[i]);
  return s;
}
function catName(c) { return (LANG !== 'ko' && CAT_TR[LANG] && CAT_TR[LANG][c]) || c; }
/* 한국어 본문 + (주석 언어면) 모국어 주석을 함께 표시 */
function bi(ko, g) { return (LANG !== 'ko' && g) ? `${ko}<span class="zh">${g}</span>` : (ko || ''); }
/* 면접심사는 귀화에만 있는 절차다. 같은 문항을 영주용에서도 말하기 연습으로 쓰지만,
   '[면접]' 이라고 적혀 있으면 영주 준비생이 자기에게도 면접이 있는 줄 알게 된다.
   데이터는 그대로 두고 화면에 그릴 때만 '[구술]' 로 바꾼다. */
const IV_TAG = { ko: ['[면접]', '[구술]'], zh: ['[面试]', '[口试]'],
                 vi: ['[Phỏng vấn]', '[Vấn đáp]'], th: ['[สัมภาษณ์]', '[ปากเปล่า]'] };
function qLabel(text) {
  if (activeExam !== 'perm' || !text) return text;
  let out = String(text);
  Object.values(IV_TAG).forEach(([from, to]) => { out = out.split(from).join(to); });
  return out;
}
/* 문제의 주석 필드(q_zh / q_vi / q_th …)를 현재 언어로 선택 */
function gl(q, base) { return (LANG !== 'ko' && q && q[base + '_' + LANG]) || ''; }
function glc(q, idx) { if (LANG === 'ko' || !q) return ''; const a = q['choices_' + LANG]; return (a && a[idx]) || ''; }
/* {ko, zh(+vi/th)} 객체에서 언어 선택 — vi/th는 T2 보조사전 폴백 */
function tx(o) { if (!o) return ''; if (o[LANG]) return o[LANG]; if (LANG !== 'ko' && T2[LANG] && T2[LANG][o.ko]) return T2[LANG][o.ko]; return o.ko || ''; }
/* 한국어 UI 문자열 → 현재 언어(vi/th는 T2 보조사전, ko/zh는 원문 그대로) */
function trUI(s) { return (LANG !== 'ko' && LANG !== 'zh' && T2[LANG] && T2[LANG][s]) ? T2[LANG][s] : s; }

/* =====================================================================
   시험 트랙 (종합평가 / 사전평가)
   - nat = 귀화용 종합평가(기존). pre = 사회통합 사전평가(레벨 배정).
   - 문제는 q.exam === 'pre' 이면 사전평가, 아니면 종합평가로 간주.
   ===================================================================== */
let activeExam = 'pre';
function examOf(q) { return q && q.exam === 'pre' ? 'pre' : 'nat'; }

/* 사전평가 단계 배정 기준표 (공식: kiiptest.org·법무부 안내문, 검증 완료)
   0단계는 점수 구간이 아니라 '구술 3점 미만'(필기 무관) — 객관식만으로는 판정 불가. */
const PRE_LEVELS = [
  { stage: 5, min: 81, max: 100, name: { ko: '5단계 · 한국사회이해', zh: '第5阶段 · 韩国社会理解' }, range: { ko: '81~100점', zh: '81~100分' } },
  { stage: 4, min: 61, max: 80, name: { ko: '4단계 · 중급2', zh: '第4阶段 · 中级2' }, range: { ko: '61~80점', zh: '61~80分' } },
  { stage: 3, min: 41, max: 60, name: { ko: '3단계 · 중급1', zh: '第3阶段 · 中级1' }, range: { ko: '41~60점', zh: '41~60分' } },
  { stage: 2, min: 21, max: 40, name: { ko: '2단계 · 초급2', zh: '第2阶段 · 初级2' }, range: { ko: '21~40점', zh: '21~40分' } },
  { stage: 1, min: 3, max: 20, name: { ko: '1단계 · 초급1', zh: '第1阶段 · 初级1' }, range: { ko: '3~20점', zh: '3~20分' } },
  { stage: 0, min: 0, max: 2, name: { ko: '0단계 · 한국어기초', zh: '第0阶段 · 韩语基础' }, range: { ko: '구술 3점 미만', zh: '口试不足3分' } },
];
function preLevelFor(score) { return PRE_LEVELS.find((l) => score >= l.min) || PRE_LEVELS[PRE_LEVELS.length - 1]; }

const EXAMS = {
  nat: {
    badge: { ko: '귀화 종합평가', zh: '归化综合评价' },
    coverOrg: { ko: '사회통합프로그램 (KIIP)', zh: '社会统合项目 (KIIP)' },
    coverTitle: { ko: '귀화용 종합평가', zh: '归化用综合评价' },
    coverSub: { ko: '필기시험 모의고사', zh: '笔试模拟考试' },
    mockSub: { ko: '실제 시험처럼 풀기 (객관식+작문+구술)', zh: '像真实考试一样作答（选择+写作+口试）' },
    practiceSub: { ko: '9개 영역별로 풀기', zh: '按9个领域练习' },
    noPrefix: 'KINAT',
    mock: { mc: 36, writing: 1, oral: 5, time: 60 * 60, ladder: false },
    points: { mc: 65, writing: 10, oral: 25 },
    grading: 'passfail',
    notices: {
      ko: [
        '귀화용 종합평가는 <b>객관식 36문항(65점) + 작문형(10점) + 구술(25점) = 100점</b>, <b>60점 이상이면 합격</b>입니다.',
        '이 모의고사는 <b>필기(객관식+작문)를 60분 안에</b> 풀고, 이어서 <b>구술 문항</b>까지 연습합니다.',
        '객관식은 ①②③④ 중 하나를 고르고, 작문은 <b>4문제가 통합된 1문제</b>를 <b>200자 원고지 1장 이내</b>로 작성합니다.',
        '객관식과 작문은 자동으로 채점됩니다. 구술만 모범답안을 보고 직접 점수를 매깁니다.',
        '실제 시험의 구술은 별도 10분 세션(<b>5문항×5점</b>)입니다. 사회통합프로그램 <b>5단계 전 과정(기본+심화) 이수</b> + 합격 시 <b>귀화 면접심사가 면제</b>됩니다.',
        '귀화허가 신청자는 <b>신청일로부터 1년 이내 재응시 2회</b>(최초 포함 총 3회)까지 가능하며, <b>3회 모두 불합격하면 귀화신청이 불허</b>됩니다.',
      ],
      zh: [
        '归化用综合评价为 <b>选择题36题(65分) + 写作(10分) + 口试(25分) = 100分</b>，<b>60分以上合格</b>。',
        '本模拟考试 <b>笔试(选择题+写作)在60分钟内</b>完成，随后继续练习<b>口试题</b>。',
        '选择题从①②③④中选一个；写作为<b>4题合并成的1道题</b>，在<b>200字稿纸1页以内</b>作答。',
        '选择题和写作都会自动评分。只有口试需要你对照范文自己打分。',
        '真实考试的口试为单独的10分钟环节（<b>5题×5分</b>）。修完社会统合项目<b>第5阶段全部课程（基本+深化）</b>并合格时，<b>免除归化面试审查</b>。',
        '归化许可申请人自<b>申请日起1年内最多可再应试2次</b>（含首次共3次），<b>3次均不合格时归化申请将不被许可</b>。',
      ],
    },
  },
  perm: {
    badge: { ko: '영주 종합평가', zh: '永居综合评价' },
    coverOrg: { ko: '사회통합프로그램 (KIIP)', zh: '社会统合项目 (KIIP)' },
    coverTitle: { ko: '영주용 종합평가', zh: '永居用综合评价' },
    coverSub: { ko: '필기시험 모의고사', zh: '笔试模拟考试' },
    mockSub: { ko: '실제 시험처럼 풀기 (객관식+작문+구술)', zh: '像真实考试一样作答（选择+写作+口试）' },
    practiceSub: { ko: '9개 영역별로 풀기', zh: '按9个领域练习' },
    noPrefix: 'KIPRAT',
    mock: { mc: 36, writing: 1, oral: 5, time: 60 * 60, ladder: false },
    points: { mc: 65, writing: 10, oral: 25 },
    grading: 'passfail',
    notices: {
      ko: [
        '영주용 종합평가는 <b>객관식 36문항(65점) + 작문형(10점) + 구술(25점) = 100점</b>, <b>60점 이상이면 합격</b>입니다.',
        '이 모의고사는 <b>필기(객관식+작문)를 60분 안에</b> 풀고, 이어서 <b>구술 문항</b>까지 연습합니다.',
        '객관식은 ①②③④ 중 하나를 고르고, 작문은 <b>4문제가 통합된 1문제</b>를 <b>200자 원고지 1장 이내</b>로 작성합니다.',
        '객관식과 작문은 자동으로 채점됩니다. 구술만 모범답안을 보고 직접 점수를 매깁니다.',
        '응시 자격: 사회통합프로그램 <b>5단계 기본과정 수료</b>, 또는 <b>사전평가 85점 이상 득점 후 2년 이내</b>. 영주용은 <b>지필(PBT)로만</b> 시행됩니다.',
      ],
      zh: [
        '永居用综合评价为 <b>选择题36题(65分) + 写作(10分) + 口试(25分) = 100分</b>，<b>60分以上合格</b>。',
        '本模拟考试 <b>笔试(选择题+写作)在60分钟内</b>完成，随后继续练习<b>口试题</b>。',
        '选择题从①②③④中选一个；写作为<b>4题合并成的1道题</b>，在<b>200字稿纸1页以内</b>作答。',
        '选择题和写作都会自动评分。只有口试需要你对照范文自己打分。',
        '应试资格：修完社会统合项目<b>第5阶段基本课程</b>，或<b>事前评价获得85分以上后2年以内</b>。永居用仅以<b>纸笔(PBT)</b>形式进行。',
      ],
    },
  },
  pre: {
    badge: { ko: '사회통합 사전평가', zh: '社会统合事前评价' },
    coverOrg: { ko: '사회통합프로그램 (KIIP)', zh: '社会统合项目 (KIIP)' },
    coverTitle: { ko: '사회통합프로그램 사전평가', zh: '社会统合项目 事前评价' },
    coverSub: { ko: '단계 배정 모의평가', zh: '级别分配模拟评价' },
    mockSub: { ko: '실제 시험처럼 풀기 (객관식+작문+구술)', zh: '像真实考试一样作答（选择+写作+口试）' },
    practiceSub: { ko: '어휘·문법·읽기·대화·문화·사회', zh: '词汇·语法·阅读·对话·文化·社会' },
    noPrefix: 'KIIP',
    /* 사전평가 필기는 총 60분이다. 객관식과 단답형에 시간이 나뉘어 있지 않고 통으로 준다
       (사회통합정보망 기본소양평가 안내: "시험시간은 총 60분").
       중간평가·종합평가는 시간을 쪼개 적는데 사전평가만 그 구분이 없다.
         중간평가  "총 50분으로 객관식(40분), 작문형(10분)"
         종합평가  "총 60분으로 객관식(50분), 작문형(10분)"  ← 50분이 아니다
       종합평가 쪽 60분은 한국이민재단 안내와도 맞는다(객관식 36문항 50분 65점,
       작문형 4문항 10분 10점, 구술 5문항 10분 25점 / 45문항·70분·100점).
       nat·perm 의 time: 60*60 은 맞게 들어가 있다. 이 줄을 근거로 깎지 말 것.
       법무부 견본 문제지 표지의 "시험시간은 50분입니다" 는 2016년 게시분이라 옛 수치다.
       같은 견본의 중간평가 40분·종합평가 55분도 지금과 다르다. 견본 표지를 근거로
       시간을 고치지 말 것. */
    mock: { mc: 48, writing: 2, oral: 5, time: 60 * 60, ladder: true },
    points: { mc: 72, writing: 3, oral: 25 },
    grading: 'level',
    notices: {
      ko: [
        '사회통합프로그램 <b>사전평가</b>는 합격·불합격 시험이 아니라, 점수에 따라 <b>0~5단계</b>를 배정하는 레벨 평가입니다.',
        '실제 시험은 <b>필기 50문항(60분, 75점)</b> + <b>구술 5문항(10분, 25점)</b> = 100점입니다. 이 모의평가는 필기(객관식+작문)를 풀고 이어서 구술을 연습합니다.',
        '객관식은 ①②③④ 중 하나를 고르고, 작문은 빈칸에 알맞은 표현을 짧게 씁니다.',
        '객관식과 작문은 자동으로 채점되어 <b>예상 배정 단계</b>를 알려줍니다. 구술만 모범답안을 보고 직접 점수를 매깁니다.',
        '실제로는 <b>구술 점수가 3점 미만이면 0단계</b>로 배정됩니다. 정확한 단계는 시험 당일 점수로 정해지며, 표시되는 단계는 <b>연습용 참고치</b>입니다.',
        'TOPIK 급수가 있으면 사전평가 없이 단계 배정이 가능합니다(<b>1급→2단계, 2급→3단계, 3급→4단계, 4급 이상→5단계</b>). 배정 단계는 <b>2년간 유효</b>하며, 사전평가에 재응시하면 이전 교육 이수 기록이 무효가 됩니다.',
      ],
      zh: [
        '社会统合项目 <b>事前评价</b>不是合格/不合格考试，而是根据分数分配 <b>0~5阶段</b>的级别测试。',
        '真实考试为 <b>笔试50题(60分钟, 75分)</b> + <b>口试5题(10分钟, 25分)</b> = 100分。本模拟评价完成笔试(选择题+写作)后继续练习口试。',
        '选择题从①②③④中选一个，写作在空格处简短填写恰当的表达。',
        '选择题和写作会自动评分，并给出 <b>预计分配阶段</b>。只有口试需要你对照范文自己打分。',
        '实际上 <b>口试不足3分则分配到0阶段</b>。准确阶段以考试当天分数为准，显示的阶段为 <b>练习参考值</b>。',
        '持有TOPIK等级者可不经事前评价直接分配阶段（<b>1级→2阶段，2级→3阶段，3级→4阶段，4级以上→5阶段</b>）。分配的阶段自分配日起<b>2年有效</b>；若重新参加事前评价，之前的教育履修记录将失效。',
      ],
    },
  },
};
function exam() { return EXAMS[activeExam]; }
/* 시험별로 분리 저장할 키(종합평가=기존 키 그대로, 사전평가=__pre 접미사) */
function ekey(base) { return activeExam === 'nat' ? base : base + '__' + activeExam; }

/* ---------- 상태 ---------- */
let BANK = [];
let CATALOG = null;
let META = { version: '-', syncedAt: null };
let quiz = null;
let writingType = 'writing';
let currentView = 'home';
let lastResult = null;
let mockSelfGrade = {}; // 모의고사 작문·구술 자가채점(qid → 0/0.5/1)
/* 그 점수를 원장·통계에 실제로 적용한 내역(qid → {frac, snap}). 자가채점 단추는
   몇 번이고 다시 누를 수 있으므로 되돌릴 자리를 함께 떠 둔다. applyMockGrade 참고. */
let mockGradeSnap = {};
let swReg = null;
let pendingMemberAction = null;
let memberReady = false;
let bankFullyLoaded = false;
let writingViewList = [];
let writingViewKey = '';

/* ---------- 유틸 ---------- */
const $ = (id) => document.getElementById(id);
/* 가입 문의용 메일. index.html 의 member-join 블록과 같은 값을 쓴다. */
const TRIAL_MAIL = 'ningning6146@gmail.com';
const NUM = ['①', '②', '③', '④', '⑤'];
/* 해설이 "③은 잘못된 설명이다" 처럼 보기 번호로 가리키는 문항이 있다.
   그런데 문제를 풀 때 보기는 섞어서 보여 주므로(orderFor), 해설의 ③ 과
   화면의 ③ 이 서로 다른 보기가 된다. 원본 번호를 화면 번호로 바꿔 준다.
   채점 결과 화면(review)은 보기를 원래 순서로 보여 주므로 손대지 않는다. */
const NUM_OF = { '①': 0, '②': 1, '③': 2, '④': 3, '⑤': 4 };
function renumber(text, order) {
  if (!text || !order || !order.length) return text;
  return String(text).replace(/[①②③④⑤]/g, (ch) => {
    const pos = order.indexOf(NUM_OF[ch]);
    return pos < 0 ? ch : NUM[pos];
  });
}
function ls(key, def) { try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; } catch { return def; } }
function save(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} }
function escHtml(s) { return String(s || '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function toast(msg, ms = 2200) { const t0 = $('toast'); t0.textContent = msg; t0.classList.remove('hidden'); clearTimeout(toast._t); toast._t = setTimeout(() => t0.classList.add('hidden'), ms); }
function fmtDate(iso) { if (!iso) return t('noSync'); const d = new Date(iso); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }
function memberStatus() { return window.GwiwhaMembership ? window.GwiwhaMembership.getStatus() : { configured: false, active: false, signedIn: false, reason: 'not_configured' }; }
function isActiveMember() { return !!memberStatus().active; }
function clearSensitiveLocalData() {
  const marker = 'nq_sensitive_migrated_v1';
  try { if (localStorage.getItem(marker) === '1') return; } catch {}
  [K.bank, K.meta, K.mockSave, K.practiceSave].forEach((key) => {
    try { localStorage.removeItem(key); } catch {}
    ['__pre', '__perm'].forEach((suffix) => { try { localStorage.removeItem(key + suffix); } catch {} });
  });
  try { localStorage.setItem(marker, '1'); } catch {}
}
function clearMemberCaches() {
  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    try { navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_MEMBER_CACHE' }); } catch {}
  }
}
function catalogExam(key = activeExam) {
  return CATALOG && CATALOG.exams && CATALOG.exams[key] ? CATALOG.exams[key] : { total: 0, mc: 0, writing: 0, oral: 0, categories: [] };
}
function catalogMcCount() { return bankFullyLoaded && BANK.length ? mcOnly().length : catalogExam().mc; }
function catalogTotalCount() { return bankFullyLoaded && BANK.length ? examBank().length : catalogExam().total; }
function qById(id) { return BANK.find((q) => q.id === id); }
/* 트랙별 문제 풀: 영주용(perm)도 귀화용(nat)과 같은 종합평가 풀을 쓰되,
   심화(tier:advanced) 문항은 귀화용에만 포함(영주=기본과정, 귀화=기본+심화). */
const poolOf = (ex) => (ex === 'pre' ? 'pre' : 'nat');
function inExam(q) { return examOf(q) === poolOf(activeExam) && !(activeExam === 'perm' && q.tier === 'advanced'); }

/* 지금 고른 시험에 실제로 나오는 문항 수.
   BANK 에는 세 트랙이 다 들어 있다. 총합을 보여 주면 영주용을 골라 놓고도
   사전평가 문항까지 센 숫자를 보게 되어 학습자가 오해한다. */
function bankExamCount() { return BANK.filter(inExam).length; }
const examBank = () => BANK.filter(inExam);
const mcOnly = () => examBank().filter((q) => q.type === 'mc');
const byType = (ty) => examBank().filter((q) => q.type === ty);
function currentQuestionFilters(extra = {}) {
  const filters = Object.assign({ exam: poolOf(activeExam) }, extra);
  if (activeExam === 'perm') filters.excludeAdvanced = true;
  return filters;
}
async function fetchMemberQuestions(extra = {}) {
  if (!window.GwiwhaMembership) throw new Error('not_configured');
  const list = await window.GwiwhaMembership.fetchQuestions(currentQuestionFilters(extra));
  return list.filter(inExam);
}
function handleQuestionLoadFailure(error, silent = false) {
  console.error('[Gwiwha] Failed to load Supabase questions', error);
  const msg = questionLoadErrorMessage(error);
  setSyncStatus(msg, true);
  if (!silent) toast(msg, 4200);
}
async function loadExerciseQuestions(filters, { silent = false } = {}) {
  try {
    return await fetchMemberQuestions(filters);
  } catch (e) {
    handleQuestionLoadFailure(e, silent);
    return [];
  }
}

/* 공유 비밀번호 잠금은 없앴다(2026-09-30, 소유자 지시).
   원래도 유료 콘텐츠를 지키는 장치가 아니었다 — 브라우저 안에서만 확인하는 값이라
   개발자도구를 열면 그냥 지나갈 수 있었고, question-catalog.json 은 잠금과 무관하게
   공개되어 있었다. 실제 인가 경계는 Supabase Auth + members + RLS 다.
   반면 이 잠금 때문에 처음 온 사람은 이 사이트가 무엇인지조차 볼 수 없었다.
   다시 넣지 말 것. */

/* =====================================================================
   초기화
   ===================================================================== */
async function init() {
  clearSensitiveLocalData();
  wireMemberJoin();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    // 새 버전 적용은 서비스워커(activate 시 창 자동 새로고침)가 담당
    navigator.serviceWorker.register('sw.js').then((reg) => { swReg = reg; }).catch(() => {});
  }
  const savedLang = ls(K.lang, null);
  LANG = savedLang || 'ko';
  activeExam = ls(K.exam, 'pre');
  loadCatalogFromStorage();
  applyStaticI18n();
  applyExamUi();
  repairInflatedMiss();   // 되풀이 채점 버그로 부풀려진 '틀린 횟수'를 한 번만 되돌린다
  wireEvents();
  wireMemberUi();
  renderMemberStatus();
  showView('home');
  renderHome();
  if (savedLang === null) openLangPicker();   // 첫 실행: 국가/언어(주석) 선택
  await loadCatalog({ silent: true });
  if (window.GwiwhaMembership) {
    window.GwiwhaMembership.onChange(onMembershipChange);
    window.GwiwhaMembership.init().then(async () => {
      memberReady = true;
      renderMemberStatus();
      renderHome();
    });
  } else {
    memberReady = true;
    renderMemberStatus();
  }
}

function loadCatalogFromStorage() {
  const cached = ls(K.catalog, null);
  if (cached && cached.exams) CATALOG = cached;
  META = { version: (CATALOG && CATALOG.version) || '-', syncedAt: null };
}

/* ---------- 다국어 적용 ---------- */
function applyStaticI18n() {
  document.documentElement.lang = LANG;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => { el.innerHTML = t(el.dataset.i18nHtml); });
  document.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
  // 언어 버튼: 현재 언어 표식(국기)만 — 영어 단어 하드코딩 제거
  $('langBtn').textContent = LANG_LABEL[LANG] || '🌐';
}
function setLang(lang) {
  if (!LANG_LABEL[lang]) return;
  LANG = lang; save(K.lang, lang);
  applyStaticI18n();
  applyExamUi();
  refreshView();
}
/* 국가/언어 선택 화면(splash) — 첫 실행 시, 또는 상단 언어 버튼으로 다시 열기 */
function openLangPicker() { const el = $('langSplash'); if (el) el.classList.remove('hidden'); }
function chooseLang(lang) { const el = $('langSplash'); if (el) el.classList.add('hidden'); setLang(lang); }

/* ---------- 시험 트랙 UI 반영 / 전환 ---------- */
function applyExamUi() {
  document.querySelectorAll('#trackSeg .seg__btn').forEach((b) => b.classList.toggle('seg__btn--active', b.dataset.exam === activeExam));
  const titleEl = document.querySelector('.appbar__title');
  if (titleEl) titleEl.textContent = '사회통합프로그램';
  const mockSub = document.querySelector('[data-go="mock"] .menu-card__sub');
  if (mockSub) mockSub.textContent = tx(exam().mockSub);
  const prSub = document.querySelector('[data-go="practice"] .menu-card__sub');
  if (prSub) prSub.textContent = tx(exam().practiceSub);
}
function setExam(key) {
  if (key === activeExam || !EXAMS[key]) return;
  showView('home');        // 진행 중인 모의고사가 있으면 현재 트랙 키로 저장 후 타이머 정지
  quiz = null; lastResult = null;
  activeExam = key; save(K.exam, key);
  applyExamUi();
  renderHome();
  toast(tx(exam().badge));
}
function refreshView() {
  if (currentView === 'home') renderHome();
  else if (currentView === 'examintro') { renderExamIntro(); const s = getMockSaveRaw(); const btn = $('examResumeBtn'); if (s) btn.textContent = t('exam.resume', s.i + 1, s.ids.length); }
  else if (currentView === 'practice') renderCategories();
  else if (currentView === 'quiz' && quiz) renderQuestion();
  else if (currentView === 'writing') renderWriting();
  else if (currentView === 'wrong') renderWrong();
  else if (currentView === 'stats') renderStats();
  else if (currentView === 'result' && lastResult) renderResult(lastResult.list, lastResult.answers, lastResult.correct, lastResult.opts);
}

/* =====================================================================
   동기화
   ===================================================================== */
async function loadCatalog({ silent = false } = {}) {
  try {
    const res = await fetch('question-catalog.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data || !data.exams) throw new Error('catalog format');
    CATALOG = data;
    save(K.catalog, CATALOG);
    META = { version: CATALOG.version || '?', syncedAt: null };
    setSyncStatus(t('sync.publicReady', catalogTotalCount()), false);
    renderHome();
    return CATALOG;
  } catch (e) {
    if (CATALOG) {
      setSyncStatus(t('sync.publicReady', catalogTotalCount()), false);
      return CATALOG;
    }
    CATALOG = {
      version: FALLBACK.version,
      exams: { pre: { total: 0, mc: 0, writing: 0, oral: 0, categories: [] }, perm: { total: 0, mc: 0, writing: 0, oral: 0, categories: [] }, nat: { total: 0, mc: 0, writing: 0, oral: 0, categories: [] } },
    };
    if (!silent) toast(t('toast.syncFail'));
    setSyncStatus(t('sync.first'), true);
    return CATALOG;
  }
}

async function ensureMemberBank({ silent = false, force = false } = {}) {
  const st = window.GwiwhaMembership ? await window.GwiwhaMembership.refreshStatus() : memberStatus();
  if (!st.active) {
    BANK = [];
    bankFullyLoaded = false;
    if (!silent) showMemberRequired(st.reason);
    return false;
  }
  if (bankFullyLoaded && BANK.length && !force) return true;
  try {
    if (!silent) toast(t('toast.syncing'));
    const list = await window.GwiwhaMembership.fetchQuestions();
    if (!Array.isArray(list) || !list.length) {
      const err = new Error('empty question bank');
      err.code = 'EMPTY_QUESTION_BANK';
      throw err;
    }
    BANK = list;
    bankFullyLoaded = true;
    META = { version: (CATALOG && CATALOG.version) || 'Supabase', syncedAt: new Date().toISOString() };
    setSyncStatus(t('sync.memberReady', t('track.' + activeExam), bankExamCount()), false);
    if (!silent) toast(t('toast.syncDone', BANK.length));
    renderHome();
    return true;
  } catch (e) {
    console.error('[Gwiwha] Failed to load Supabase questions', e);
    BANK = [];
    bankFullyLoaded = false;
    const msg = questionLoadErrorMessage(e);
    setSyncStatus(msg, true);
    if (!silent) toast(msg, 4200);
    return false;
  }
}

function questionLoadErrorMessage(error) {
  const code = String((error && error.code) || '');
  const message = String((error && error.message) || '').toLowerCase();
  if (code === 'PGRST205' || message.includes("could not find the table 'public.questions'")) return t('questions.missing');
  if (code === 'EMPTY_QUESTION_BANK') return t('questions.empty');
  if (code === '42501' || message.includes('permission denied') || message.includes('row-level security')) return t('questions.permission');
  return t('questions.loadFail');
}

async function sync({ silent = false } = {}) {
  const btn = $('syncBtn');
  btn.classList.add('is-syncing');
  if (swReg) { try { swReg.update(); } catch (e) {} } // 동기화 시 앱(서비스워커) 업데이트도 점검
  try {
    await loadCatalog({ silent: true });
    if (isActiveMember()) await ensureMemberBank({ silent, force: true });
    else {
      BANK = [];
      bankFullyLoaded = false;
      setSyncStatus(t('sync.publicReady', catalogTotalCount()), false);
      if (!silent) toast(t('sync.publicReady', catalogTotalCount()));
      renderHome();
    }
  } catch (e) {
    setSyncStatus(t('sync.first'), true);
    if (!silent) toast(t('toast.syncFail'));
  } finally { btn.classList.remove('is-syncing'); }
}
function setSyncStatus(text, isError) { const el = $('syncStatus'); el.textContent = text; el.classList.toggle('is-error', !!isError); }

/* =====================================================================
   화면 전환
   ===================================================================== */
const VIEWS = ['home', 'practice', 'examintro', 'quiz', 'writing', 'result', 'wrong', 'stats'];
function showView(name) {
  // 같은 화면을 다시 그리는 경우(언어 변경 등)에는 스크롤을 건드리지 않는다.
  // 결과 화면에서 refreshView() 가 renderResult 를 다시 부르면 여기로 들어오는데,
  // 화면이 바뀐 것이 아닌데도 맨 위로 튀어 올라 읽던 자리를 잃는다.
  const viewChanged = currentView !== name;
  currentView = name;
  stopSpeak(); // G: 화면을 옮기면 읽어 주던 음성을 멈춘다
  VIEWS.forEach((v) => $('view-' + v).classList.toggle('hidden', v !== name));
  if (name !== 'quiz') {
    document.body.classList.remove('exam-mode');
    // 퀴즈를 벗어나면(예: 홈으로) 진행 상황 저장 후 타이머 정지(중복 방지)
    saveMockProgress();
    savePracticeProgress();
    if (quiz && quiz.timer) { clearInterval(quiz.timer); quiz.timer = null; }
  }
  if (viewChanged) window.scrollTo(0, 0);
}

/* =====================================================================
   회원 로그인 / 권한
   ===================================================================== */
function memberReasonMessage(reason) {
  if (reason === 'not_configured') return t('member.config');
  if (reason === 'invalid_otp') return t('member.badOtp');
  if (reason === 'trial_done') return t('member.trial_done');
  if (reason === 'not_member') return t('member.notMember');
  if (reason === 'inactive') return t('member.inactive');
  if (reason === 'email_required') return t('member.emailReq');
  if (reason === 'otp_required') return t('member.otpReq');
  if (reason === 'network') return t('member.network');
  return t('member.desc');
}
function setMemberMessage(msg, kind) {
  const el = $('memberMessage');
  if (!el) return;
  el.textContent = msg || '';
  el.classList.toggle('is-error', kind === 'error');
  el.classList.toggle('is-ok', kind === 'ok');
}
function openMemberModal(reason) {
  const st = memberStatus();
  const modal = $('memberModal');
  if (!modal) return;
  const emailInput = $('memberEmail');
  if (emailInput && st.email) emailInput.value = st.email;
  modal.classList.remove('hidden');
  $('memberLogoutBtn').classList.toggle('hidden', !st.signedIn);
  setMemberMessage(reason ? memberReasonMessage(reason) : '', reason ? 'error' : '');
  setTimeout(() => {
    const target = st.signedIn ? $('memberOtp') : $('memberEmail');
    if (target) target.focus();
  }, 60);
}
/* 메일 주소 복사 — 휴대폰에서 길게 눌러 고르는 것보다 확실하다.
   clipboard API 가 없거나 막힌 브라우저에서는 조용히 넘어간다(주소는 화면에 그대로 보인다). */
function wireMemberJoin() {
  const btn = $('memberJoinCopy');
  const mail = $('memberJoinMail');
  if (!btn || !mail) return;
  btn.addEventListener('click', async () => {
    const addr = mail.textContent.trim();
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(addr);
      else {
        const ta = document.createElement('textarea');
        ta.value = addr; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
      }
      toast(t('member.joinCopied'));
    } catch { /* 복사가 막힌 환경 — 주소가 화면에 보이므로 그대로 둔다 */ }
  });
}
function closeMemberModal() {
  const modal = $('memberModal');
  if (modal) modal.classList.add('hidden');
  setMemberMessage('', '');
}
function showMemberRequired(reason) {
  openMemberModal(reason || memberStatus().reason || 'not_signed_in');
}
async function requireMembership(action, options = {}) {
  const st = window.GwiwhaMembership ? await window.GwiwhaMembership.refreshStatus() : memberStatus();
  renderMemberStatus();
  const runAction = async () => {
    if (options.loadBank) {
      const ok = await ensureMemberBank({ silent: true });
      if (!ok) return false;
    }
    if (typeof action === 'function') await action();
    return true;
  };
  if (st.active) {
    return runAction();
  }
  pendingMemberAction = action ? runAction : null;
  showMemberRequired(st.reason);
  return false;
}
async function runPendingMemberAction() {
  const action = pendingMemberAction;
  pendingMemberAction = null;
  if (typeof action === 'function') await action();
}
function onMembershipChange(st) {
  renderMemberStatus();
  if (!st.active) {
    BANK = [];
    bankFullyLoaded = false;
    writingViewList = [];
    writingViewKey = '';
    clearMemberCaches();
    META = { version: (CATALOG && CATALOG.version) || '-', syncedAt: null };
    if (['quiz', 'writing', 'wrong', 'result'].includes(currentView)) {
      quiz = null;
      showView('home');
      renderHome();
    }
  }
}
function memberIconSvg() {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/></svg>';
}
function closeMemberAccountMenu() {
  const menu = $('memberAccountMenu');
  const btn = $('memberTopBtn');
  if (menu) menu.classList.add('hidden');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}
async function signOutMemberUi() {
  if (window.GwiwhaMembership) await window.GwiwhaMembership.signOut();
  BANK = [];
  bankFullyLoaded = false;
  writingViewList = [];
  writingViewKey = '';
  clearMemberCaches();
  pendingMemberAction = null;
  closeMemberModal();
  closeMemberAccountMenu();
  renderMemberStatus();
  renderHome();
}
function renderMemberStatus() {
  const box = $('memberStatus');
  if (!box) return;
  const st = memberStatus();
  const icon = `<span class="member-chip__avatar">${memberIconSvg()}</span>`;
  if (st.signedIn) {
    const email = escHtml(st.email || '');
    const state = escHtml(st.active ? t('member.ready') : memberReasonMessage(st.reason));
    box.innerHTML =
      `<button type="button" class="member-chip member-chip--signed" id="memberTopBtn" aria-haspopup="menu" aria-expanded="false" title="${email}">${icon}<span class="member-chip__email">${email}</span></button>` +
      `<div class="member-menu hidden" id="memberAccountMenu" role="menu">` +
      `<div class="member-menu__email">${email}</div>` +
      `<div class="member-menu__state">${state}</div>` +
      `<button type="button" class="btn btn--ghost member-menu__logout" id="memberMenuLogoutBtn" role="menuitem">${t('member.logout')}</button>` +
      `</div>`;
  } else {
    const label = escHtml(t('member.loginShort'));
    box.innerHTML = `<button type="button" class="member-chip member-chip--icon" id="memberTopBtn" aria-label="${label}" title="${label}">${icon}</button>`;
  }
  const btn = $('memberTopBtn');
  if (btn) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const cur = memberStatus();
      if (cur.signedIn) {
        const menu = $('memberAccountMenu');
        const open = menu && menu.classList.contains('hidden');
        if (menu) menu.classList.toggle('hidden', !open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      } else openMemberModal(cur.configured ? '' : 'not_configured');
    });
  }
  const logout = $('memberMenuLogoutBtn');
  if (logout) logout.addEventListener('click', (e) => { e.stopPropagation(); signOutMemberUi(); });
}
function wireMemberUi() {
  const cancel = $('memberCancelBtn');
  if (cancel) cancel.addEventListener('click', () => { pendingMemberAction = null; closeMemberModal(); });
  const modal = $('memberModal');
  if (modal) modal.addEventListener('click', (e) => { if (e.target === modal) { pendingMemberAction = null; closeMemberModal(); } });
  document.addEventListener('click', (e) => {
    const box = $('memberStatus');
    if (box && !box.contains(e.target)) closeMemberAccountMenu();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMemberAccountMenu(); });
  const send = $('memberSendOtpBtn');
  if (send) send.addEventListener('click', async () => {
    if (!window.GwiwhaMembership) { setMemberMessage(t('member.config'), 'error'); return; }
    send.disabled = true;
    setMemberMessage(t('member.loading'), '');
    const res = await window.GwiwhaMembership.sendOtp($('memberEmail').value);
    send.disabled = false;
    if (res.ok) {
      $('memberEmail').value = res.email;
      setMemberMessage(t('member.sent'), 'ok');
      $('memberOtp').focus();
    } else setMemberMessage(memberReasonMessage(res.reason), 'error');
  });
  const form = $('memberOtpForm');
  if (form) form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!window.GwiwhaMembership) { setMemberMessage(t('member.config'), 'error'); return; }
    $('memberVerifyBtn').disabled = true;
    setMemberMessage(t('member.loading'), '');
    const res = await window.GwiwhaMembership.verifyOtp($('memberEmail').value, $('memberOtp').value);
    $('memberVerifyBtn').disabled = false;
    renderMemberStatus();
    if (!res.ok) {
      const reason = res.status ? res.status.reason : res.reason;
      setMemberMessage(memberReasonMessage(reason), 'error');
      return;
    }
    setMemberMessage(t('member.ready'), 'ok');
    closeMemberModal();
    await runPendingMemberAction();
  });
  const logout = $('memberLogoutBtn');
  if (logout) logout.addEventListener('click', signOutMemberUi);
}

/* =====================================================================
   홈
   ===================================================================== */
/* 처음 온 사람에게 이 앱이 무엇인지 먼저 알려 준다.
   회원이면 숨긴다 — 이미 쓰고 있는 사람에게는 자리만 차지한다.
   문항 수는 목차(question-catalog.json)에서 읽으므로 로그인 전에도 보인다. */
function renderIntroCard() {
  const card = $('introCard');
  if (!card) return;
  if (isActiveMember()) { card.classList.add('hidden'); return; }
  const c = catalogExam();
  $('introTitle').textContent = t('intro.title');
  $('introCounts').textContent = t('intro.counts', t('track.' + activeExam),
    c.mc || 0, c.writing || 0, c.oral || 0);
  // 트랙마다 해당되는 것만 보여 준다. 귀화 전용 문항 이야기는 귀화용에만 해당한다.
  const second = activeExam === 'nat' ? 'intro.p2'
               : activeExam === 'perm' ? 'intro.p2perm' : null;
  const keys = ['intro.p1'].concat(second ? [second] : []).concat(['intro.p3', 'intro.p4']);
  $('introList').innerHTML = keys.map((k) => `<li>${t(k)}</li>`).join('');
  // 체험 버튼 — 이 트랙을 아직 안 써 봤으면 권하고, 다 썼으면 그렇다고 알린다
  const btn = $('trialBtn');
  if (btn) {
    const done = trialUsed(activeExam);
    btn.textContent = t('trial.try');
    btn.disabled = false;
    btn.classList.remove('hidden');
  }
  card.classList.remove('hidden');
}
function renderHome() {
  $('wrongCount').textContent = t('wrongCount', wrongCount());
  const mc = catalogMcCount();
  $('bankInfo').textContent = t('bankInfo', META.version, mc, fmtDate(META.syncedAt));
  if (isActiveMember() && bankFullyLoaded && BANK.length) setSyncStatus(t('sync.memberReady', t('track.' + activeExam), bankExamCount()), false);
  else setSyncStatus(t('sync.publicReady', catalogTotalCount()), false);

  renderIntroCard();
  renderExamDate();

  // 진행 중인 모의고사 이어풀기 배너
  const s = getMockSaveRaw();
  const rb = $('resumeBanner');
  if (s) { rb.textContent = t('resume.banner', s.i + 1, s.ids.length); rb.classList.remove('hidden'); }
  else rb.classList.add('hidden');
}

/* =====================================================================
   A3. 시험일 카운트다운·페이싱 (트랙별 저장키 nq_examdate + ekey)
   ===================================================================== */
function daysUntil(iso) {
  if (!iso) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(iso + 'T00:00:00'); target.setHours(0, 0, 0, 0);
  return Math.round((target - today) / 86400000);
}
/* 하루 권장 문항수 = ceil((미풀이 MC + 오답노트 수) / 남은 일수), 최소 10 */
function pacePerDay(daysLeft) {
  const s = ls(ekey(K.stats), { total: 0, correct: 0, cat: {} });
  const donePer = s.cat ? Object.values(s.cat).reduce((a, c) => a + (c.t || 0), 0) : 0;
  const totalMc = catalogMcCount();
  const remaining = Math.max(0, totalMc - donePer) + wrongCount();
  const per = Math.ceil(remaining / Math.max(1, daysLeft));
  return { per: Math.max(10, per), remaining };
}
function renderExamDate() {
  const card = $('examDateCard'); if (!card) return;
  const iso = ls(ekey(K.examdate), '') || '';
  const input = $('examDateInput'); if (input) input.value = iso;
  const info = $('examDateInfo');
  const clearBtn = $('examDateClear');
  if (clearBtn) clearBtn.classList.toggle('hidden', !iso);
  if (!iso) { if (info) info.innerHTML = `<span class="examdate-hint">${t('examdate.hint')}</span>`; return; }
  const d = daysUntil(iso);
  if (d < 0) { if (info) info.innerHTML = `<span class="examdate-past">${t('examdate.past')}</span>`; return; }
  const dLabel = d === 0 ? t('examdate.today') : t('examdate.dday', d);
  const { per } = pacePerDay(Math.max(1, d));
  if (info) info.innerHTML =
    `<span class="examdate-dday">${dLabel}</span>` +
    `<span class="examdate-pace">${t('examdate.pace', per)}</span>`;
}
function setExamDate(iso) { save(ekey(K.examdate), iso || ''); renderExamDate(); }
function clearExamDate() { try { localStorage.removeItem(ekey(K.examdate)); } catch {} renderExamDate(); }

/* =====================================================================
   영역별 연습
   ===================================================================== */
function renderCategories() {
  // 진행 중인 연습 이어풀기 배너
  const s = getPracticeSaveRaw();
  const rb = $('practiceResume');
  if (s) { const lab = s.label ? catName(s.label) : t('practice.allLabel'); rb.textContent = t('resume.practice', lab, s.i + 1, s.ids.length); rb.classList.remove('hidden'); }
  else rb.classList.add('hidden');

  renderDiffSeg();
  const diff = diffMode();
  const cats = {};
  const haveBank = bankFullyLoaded && BANK.length;
  if (haveBank) byDiff(mcOnly()).forEach((q) => { cats[q.category] = (cats[q.category] || 0) + 1; });
  else (catalogExam().categories || []).forEach((c) => { if (c.mc) cats[c.category] = diff === 'all' ? c.mc : null; });
  // 난이도를 건 채로 은행이 아직 없으면 목차의 개수는 사실과 다르다. 세는 척하지 않는다.
  const total = diff === 'all' ? catalogMcCount()
    : haveBank ? byDiff(mcOnly()).length : null;
  const wrap = $('categoryList');
  wrap.innerHTML = '';
  // A5: 약점 우선 모드 — 영역별 오답률 가중 무작위 출제
  const weakCard = catItem(t('practice.weak'), total, () => startPracticeAll(true), t('practice.weakSub'));
  weakCard.classList.add('cat-item--weak');
  wrap.appendChild(weakCard);
  wrap.appendChild(catItem(t('practice.all'), total, () => startPracticeAll(false)));
  sortCats(Object.keys(cats)).forEach((c) => {
    wrap.appendChild(catItem(catName(c), cats[c], () => startPracticeCategory(c)));
  });
}
/* ---------- 난이도 고르기 ----------
   이용자가 "웹에서 풀던 문제보다 책 문제가 훨씬 어렵다"고 했다. 실제로 재어 보니
   갈리는 지점은 주제가 아니라 선택지의 생김새였다. 기출·기본 문제는 선택지가
   '청산리 대첩' 같은 낱말(평균 6자)인데, 교재 실전 문제는 '국민들의 의사를 반영해
   국가 예산안을 심의하고 확정하는 역할을 한다' 같은 완결된 문장(평균 16자)이다.
   그래서 선택지 평균 길이로 가른다. 문제마다 표시를 달아 3천 행을 다시 올리는 대신
   화면에서 그때그때 재는 쪽을 택했다(표시가 빠진 문제가 생기지 않는다). */
const HARD_CHOICE_LEN = 9;      // 선택지 평균 이 길이 이상이면 '문장형'
/* 조합형(`ㄱ, ㄴ` / `(가), (다)`)은 선택지가 짧아도 어려운 축이다.
   보기 네 개의 참·거짓을 전부 가려야 답이 나오기 때문에, 길이로만 재면
   가장 어려운 유형이 '단어형'으로 빠져 버린다. */
const COMBO_CHOICE = /^[\sㄱ-ㅎ(),·가나다라]+$/;
function isHardQ(q) {
  if (!q || !q.choices || !q.choices.length) return false;
  const texts = q.choices.map((c) => String(c).replace(/<[^>]+>/g, ''));
  const avg = texts.reduce((sum, c) => sum + c.length, 0) / texts.length;
  if (avg >= HARD_CHOICE_LEN) return true;
  return texts.filter((c) => c.length <= 12 && COMBO_CHOICE.test(c)).length >= 3;
}
/* 2026-10-28. '긴 지문' 갈래를 더했다. 사용자가 '문장형'(중국어 이름이 长句题 였다)을
   누르고 "이런 문제도 긴 문제냐" 고 물었다. 가리키는 것이 서로 달랐다 — 문장형은
   **보기**가 문장인 문제를 고르는 것이고, 읽을 글 자체가 긴 문제를 모아 주는 갈래는
   아예 없었다. 중국어 이름도 整句型 으로 바꿔 보기를 가리킨다는 것을 분명히 했다.
   사전평가는 84문항(모두 읽기·이해), 종합평가는 115문항(한국어 110 · 사회 3 · 법 1 ·
   경제 1)이 걸린다. 영역 카드는 0개인 영역에 키를 만들지 않으므로 저절로 숨는다.
   2026-10-26 사전평가에서 필기 57/75 를 받은 사용자가 "시간이 모자랐다" 고 했다.
   긴 지문만 따로 몰아 푸는 자리가 필요하다. */
function diffMode() { const v = ls(ekey(K.diff), 'all'); return (v === 'hard' || v === 'easy' || v === 'long' || (v === 'advanced' && activeExam !== 'pre')) ? v : 'all'; }
function setDiffMode(v) { save(ekey(K.diff), v); }
function byDiff(list) {
  const m = diffMode();
  if (m === 'advanced') return list.filter(q => q.practiceLevel === 'advanced');
  if (m === 'all') return list;
  if (m === 'long') return list.filter((q) => qLen(q) >= LONG_Q);
  return list.filter((q) => (m === 'hard' ? isHardQ(q) : !isHardQ(q)));
}
/* 난이도를 걸면 개수를 세는 데 문제 본문이 필요하다. 목차만으로는 셀 수 없으니
   은행을 받아 온 뒤 다시 그린다. */
function renderDiffSeg() {
  const seg = $('diffSeg');
  if (!seg) return;
  const cur = diffMode();
  const advanced = {
    ko: ['강화 훈련', '추론과 비슷한 선택지 구별을 연습하는 강화 문항입니다.'],
    zh: ['强化训练', '集中练习间接推理、同义改写和相近选项辨析。'],
    vi: ['Luyện nâng cao', 'Luyện suy luận, diễn đạt lại và phân biệt lựa chọn gần nhau.'],
    th: ['ฝึกขั้นสูง', 'ฝึกอนุมาน ถอดความ และแยกตัวเลือกใกล้เคียง']
  }[LANG] || ['강화 훈련', '추론과 비슷한 선택지 구별을 연습하는 강화 문항입니다.'];
  const modes = ['all', 'hard', 'easy', 'long'].concat(activeExam === 'pre' ? [] : ['advanced']);
  seg.innerHTML = modes.map((m) =>
    `<button class="seg__btn${m === cur ? ' seg__btn--active' : ''}" data-diff="${m}">${m === 'advanced' ? advanced[0] : t('diff.' + m)}</button>`).join('');
  seg.querySelectorAll('[data-diff]').forEach((b) => {
    b.addEventListener('click', () => {
      const m = b.dataset.diff;
      if (m === diffMode()) return;
      setDiffMode(m);
      if (m === 'all') { renderCategories(); return; }
      // 은행이 아직 없으면 받아 온 뒤에 다시 그린다(개수를 세야 하므로).
      requireMembership(() => { renderCategories(); }, { loadBank: true });
      renderCategories();
    });
  });
  const hint = $('diffHint');
  if (hint) {
    hint.textContent = cur === 'hard' ? t('diff.hint') : cur === 'easy' ? t('diff.hintEasy')
                     : cur === 'long' ? t('diff.hintLong') : cur === 'advanced' ? advanced[1] : '';
    hint.classList.toggle('hidden', cur === 'all');
  }
}

/* 영역 카드 순서 — 문제은행에 처음 나온 순서가 아니라 교재 영역 순서로 보여 준다 */
const CAT_ORDER = ['한국어', '어휘', '문법', '읽기·이해', '대화',
  '사회', '한국사회', '교육', '문화', '한국문화', '정치', '경제', '법', '역사', '지리'];
function sortCats(list) {
  const rank = (c) => { const i = CAT_ORDER.indexOf(c); return i < 0 ? CAT_ORDER.length : i; };
  return list.slice().sort((a, b) => rank(a) - rank(b));
}
/* A5: 영역별 오답률(가중치 = 1 + 오답률×3, 기록 없으면 1)로 가중 무작위 정렬 */
function weakPriorityOrder(list) {
  const s = ls(ekey(K.stats), { total: 0, correct: 0, cat: {} });
  const wrongRate = (cat) => {
    const c = s.cat && s.cat[cat];
    if (!c || !c.t) return 0;
    return 1 - (c.c || 0) / c.t;
  };
  // 각 문항에 (가중치 × 난수) 키를 부여해 내림차순 정렬 → 가중 셔플
  return list.map((q) => {
    const w = 1 + wrongRate(q.category) * 3;
    return { q, key: Math.pow(Math.random(), 1 / w) };
  }).sort((a, b) => b.key - a.key).map((x) => x.q);
}
/* 통계 화면에서 "이 영역만 연습" 진입 */
function practiceCategory(cat) {
  startPracticeCategory(cat);
}
/* 아직 한 번도 안 풀어 본 문항을 앞에 세운다. 연습은 그 영역을 통째로 내보내므로
   끝까지 하면 어차피 다 보지만, 중간에 그만두는 일이 많다. 안 본 것부터 나와야
   '본 것만 계속 보고 안 본 것은 계속 안 보는' 일이 생기지 않는다. */
function unseenFirst(list) {
  const seen = seenSet();
  const fresh = [], done = [];
  (list || []).forEach((q) => { (seen.has(q.id) ? done : fresh).push(q); });
  return shuffle(fresh).concat(shuffle(done));
}
function startPracticeAll(weak) {
  requireMembership(async () => {
    const pool = byDiff(await loadExerciseQuestions({ type: 'mc' }));
    const list = weak ? weakPriorityOrder(pool) : unseenFirst(pool);
    if (!list.length) { toast(t('toast.noQ')); return; }
    startQuiz(list, 'practice');
  });
}
function startPracticeCategory(cat) {
  requireMembership(async () => {
    const pool = byDiff(await loadExerciseQuestions({ type: 'mc', category: cat }));
    const list = unseenFirst(pool);
    if (!list.length) { toast(t('toast.noQ')); return; }
    startQuiz(list, 'practice');
  });
}
function catItem(name, count, onClick, sub) {
  const el = document.createElement('button');
  el.className = 'cat-item';
  const nameHtml = sub
    ? `<span class="cat-item__name"><span class="cat-item__label">${name}</span><span class="cat-item__sub">${sub}</span></span>`
    : `<span>${name}</span>`;
  // count 가 null 이면 아직 셀 수 없다는 뜻이다(은행을 받기 전). 0개라고 속이지 않는다.
  const countHtml = count === null || count === undefined ? '…' : t('cat.count', count);
  el.innerHTML = `${nameHtml}<span class="cat-item__count">${countHtml}</span>`;
  el.addEventListener('click', onClick);
  return el;
}

/* =====================================================================
   퀴즈 엔진
   ===================================================================== */
function startQuiz(questions, mode, resume) {
  if (!questions.length) { toast(t('toast.noQ')); return; }
  /* 새 시험을 시작하면 '체험으로 푼 회차' 표시는 내려간다. 체험 자체는
     startTrialExam 이 이 호출 뒤에 다시 켠다. */
  isTrialRun = !!(resume && resume.trial);
  // quiz 를 갈아 끼우기 전에 돌던 타이머를 반드시 끈다.
  // 여기서 놓치면 핸들을 잃은 채로 계속 돌면서 새 시험의 남은 시간을 깎고,
  // 0 이하가 된 뒤에는 매초 gradeMock 을 불러 기록이 수십 개씩 쌓인다.
  if (quiz && quiz.timer) { clearInterval(quiz.timer); quiz.timer = null; }
  quiz = {
    mode, list: questions,
    i: resume ? Math.min(Math.max(0, resume.i || 0), questions.length - 1) : 0,
    answers: resume && resume.answers ? resume.answers : new Array(questions.length).fill(null),
    text: resume ? (resume.text || {}) : {},
    graded: mode === 'practice' || mode === 'wrong',
    order: resume ? (resume.order || {}) : {}, // A1: 보기 표시 순서(표시위치→원본인덱스), 문항별 지연 생성
    /* 헷갈리는 문항에 표시해 두고 나중에 돌아오게 한다. 실제 시험에서도 다들 하는 일이고,
       답을 골라 놓았는지(초록)와 자신이 없는지(분홍)는 다른 정보다. 번호별 참/거짓. */
    flags: resume ? (resume.flags || {}) : {},
    timer: null,
    timeLeft: resume && Number.isFinite(resume.timeLeft) ? resume.timeLeft : (activeExam === 'pre' ? 3600 : 3000),
    phase: resume && resume.phase || (activeExam === 'pre' ? 'paper' : 'mc'),
  };
  // Migrate in-progress mocks saved before separate section timers existed.
  if (mode === 'mock' && resume && !resume.phase && resume.answers) {
    quiz.phase = questionPhase(quiz.list[quiz.i]);
    quiz.timeLeft = Math.min(quiz.timeLeft, quiz.phase === 'paper' ? 3600 : quiz.phase === 'mc' ? 3000 : 600);
  }
  showView('quiz');
  const isMock = mode === 'mock';
  document.body.classList.toggle('exam-mode', isMock);
  $('examBanner').classList.toggle('hidden', !isMock);
  $('quizTimer').classList.toggle('hidden', !isMock);
  $('fsBtn').classList.toggle('hidden', !isMock);
  updateFsBtn();
  $('quizCat').classList.toggle('hidden', isMock);
  if (isMock) startTimer();
  setNavCollapsed(navIsNarrow());
  renderQuestion();
}

/* ---------- 모의고사 중간 저장 / 이어풀기 ---------- */
function hydrateSavedQuiz(s) {
  if (!s || !Array.isArray(s.ids) || !s.ids.length) return null;
  const list = s.trial && Array.isArray(s.trialList) ? s.trialList : s.ids.map(qById).filter(Boolean);
  return list.length === s.ids.length ? Object.assign({}, s, { list }) : null;
}
function getSavedQuizRaw(key) {
  const s = ls(ekey(key), null);
  return s && Array.isArray(s.ids) && s.ids.length ? s : null;
}
function getMockSaveRaw() { return getSavedQuizRaw(K.mockSave); }
function getMockSave() { return hydrateSavedQuiz(getMockSaveRaw()); }
function clearMockSave() { try { localStorage.removeItem(ekey(K.mockSave)); } catch {} }
function saveMockProgress() {
  /* 채점이 끝난 시험은 다시 저장하지 않는다. gradeMock 이 clearMockSave 로 지워도
     곧바로 renderResult → showView('result') 가 이리로 들어와 되살려 놓고 있었다.
     그러면 다 푼 시험이 '이어서 풀기' 로 남아 다시 열리고, 표시와 남은 시간까지 돌아온다. */
  if (!quiz || quiz.mode !== 'mock' || quiz.scored) return;
  save(ekey(K.mockSave), { ids: quiz.list.map((q) => q.id), i: quiz.i, answers: quiz.answers, text: quiz.text, order: quiz.order, flags: quiz.flags, timeLeft: quiz.timeLeft, phase: quiz.phase, trial: isTrialRun, trialList: isTrialRun ? quiz.list : undefined, savedAt: new Date().toISOString() });
}

/* ---------- 영역별 연습 중간 저장 / 이어풀기 ---------- */
function getPracticeSaveRaw() { return getSavedQuizRaw(K.practiceSave); }
function getPracticeSave() { return hydrateSavedQuiz(getPracticeSaveRaw()); }
function clearPracticeSave() { try { localStorage.removeItem(ekey(K.practiceSave)); } catch {} }
function savePracticeProgress() {
  if (!quiz || quiz.mode !== 'practice') return;
  const cats = new Set(quiz.list.map((q) => q.category));
  save(ekey(K.practiceSave), { ids: quiz.list.map((q) => q.id), i: quiz.i, answers: quiz.answers, order: quiz.order, label: cats.size === 1 ? [...cats][0] : null, savedAt: new Date().toISOString() });
}
function resumePractice() {
  const s = getPracticeSave();
  if (!s) { clearPracticeSave(); renderCategories(); return; }
  startQuiz(s.list, 'practice', { i: s.i, answers: s.answers, order: s.order });
  toast(t('toast.resumed'));
}

function renderExamIntro() {
  const e = exam();
  const org = document.querySelector('.exam-cover__org');
  const title = document.querySelector('.exam-cover__title');
  const sub = document.querySelector('.exam-cover__subtitle');
  if (org) org.textContent = tx(e.coverOrg);
  if (title) title.textContent = tx(e.coverTitle);
  if (sub) sub.textContent = tx(e.coverSub);
  const ol = $('examNoticeList');
  if (ol) { const ns = (LANG === 'zh' && e.notices.zh) ? e.notices.zh : e.notices.ko.map(trUI); ol.innerHTML = ns.map((n) => `<li>${n}</li>`).join(''); }
}
function showExamIntro() {
  renderExamIntro();
  $('examNo').value = exam().noPrefix + '-' + String(Math.floor(1000 + Math.random() * 9000));
  const s = getMockSaveRaw();
  const btn = $('examResumeBtn');
  if (s) { btn.textContent = t('exam.resume', s.i + 1, s.ids.length); btn.classList.remove('hidden'); }
  else btn.classList.add('hidden');
  showView('examintro');
}
/* 지문 길이를 실제 시험에 맞춘다.
   법무부 종합평가 견본을 문항별로 세어 보면 문항+지문 길이가
   100~199자인 것이 21%, 200자 넘는 것이 3% 다. 36문항으로 치면
   중간 길이 7문항, 긴 지문 1~2문항이다. 사용자도 교재 모의고사를 풀고
   "아주 긴 건 두 개쯤, 중간 길이는 많다" 고 했다.
   그런데 은행에서 그냥 뽑으면 중간 2.3문항·긴 것 0.6문항밖에 안 들어온다.
   긴 지문은 전체 1,372문항 중 24개뿐이라 확률로는 거의 안 나온다.
   읽는 부담이야말로 이 시험에서 갈리는 지점이라, 연습에서 빠지면 안 된다. */
const XLONG_Q = 420;         // 한 단락으로 이어지는 '초장문'
const LONG_Q = 200;          // 이 길이를 넘으면 '긴 지문'
const MID_Q = 100;           // 여기부터 '중간 길이'
/* 2026-10-27. 이 앱 사용자가 실제 사전평가에서 받은 지문의 길이를 직접 보여 주었다 —
   줄바꿈 없이 한 단락으로 이어지는 450~550자였다. 그때까지 題庫에서 가장 긴 지문이
   393자여서 그만한 것이 한 편도 없었다(법무부 공개 견본도 최대 358자라 현행보다 짧다).
   초장문 12편을 새로 넣고, 한 회차에 두 편이 꼭 들어가도록 따로 센다.
   사용자의 말: "연습할 때 어려워야 시험장에서 쉽다." */
const WANT_XLONG = 2;
const WANT_LONG = 2;
const WANT_MID = 7;
function qLen(q) { return String(q && q.q || '').replace(/<[^>]+>/g, '').length; }
function matchPassageLength(picked, pool, wantLong, wantMid, wantXLong) {
  const band = (q) => (qLen(q) >= XLONG_Q ? 'xlong' : qLen(q) >= LONG_Q ? 'long' : qLen(q) >= MID_Q ? 'mid' : 'short');
  let out = picked.slice();
  /* 어떤 문항을 빼고 그 자리에 넣을지. 긴 지문을 채울 때 짧은 문항이 남아 있지 않은
     영역이 있다(사전평가 읽기·이해는 180문항 중 짧은 것이 19개뿐이다). 그때는
     중간 길이 문항을 내준다. 내주지 않으면 긴 지문이 한 개도 안 들어간다. */
  const donorsFor = (kind) => (kind === 'xlong' ? ['short', 'mid', 'long'] : kind === 'long' ? ['short', 'mid'] : ['short']);
  const fill = (kind, want) => {
    const have = out.filter((q) => band(q) === kind).length;
    let need = want - have;
    if (need <= 0) return;
    const used = new Set(out.map((q) => q.id));
    // 같은 영역 안에서만 바꿔 끼운다. 영역별 개수는 그대로 둔다.
    // 넣는 쪽이 심화면 귀화 회차의 심화가 10개를 넘는다(교재 430쪽 교체표가 10개로 정한다)
    const cand = freshFirst(pool.filter((q) => band(q) === kind && q.tier !== 'advanced' && !used.has(q.id)), recentSet());
    for (const fresh of cand) {
      if (need <= 0) break;
      let i = -1;
      for (const donor of donorsFor(kind)) {
        i = out.findIndex((q) => band(q) === donor && q.category === fresh.category
          && q.tier !== 'advanced');   // 심화는 회차마다 개수가 정해져 있으니 건드리지 않는다
        if (i >= 0) break;
      }
      if (i < 0) continue;
      used.delete(out[i].id); used.add(fresh.id);
      out[i] = fresh; need -= 1;
    }
  };
  /* 모자랄 때만 채우면 반대쪽으로 넘어간다. 읽기 문항을 보강한 뒤로는 한국어 영역에
     긴 지문이 많아져서, 그냥 뽑으면 36문항에 4~5개가 들어왔다. 실제 시험은 2개쯤이다.
     연습이 실제보다 어려우면 점수가 실력보다 낮게 나와 학습자가 잘못 판단한다.
     그래서 남을 때는 같은 영역의 짧은 문항으로 되돌린다. */
  const trim = (kind, want) => {
    let extra = out.filter((q) => band(q) === kind).length - want;
    if (extra <= 0) return;
    const used = new Set(out.map((q) => q.id));
    for (let i = 0; i < out.length && extra > 0; i++) {
      const q = out[i];
      if (band(q) !== kind || q.tier === 'advanced') continue;
      // 넣는 쪽도 심화면 안 된다. 귀화 회차의 심화는 교재 교체표대로 10개로 정해져 있다.
      const cand = freshFirst(pool.filter((p) => p.category === q.category
        && band(p) !== kind && p.tier !== 'advanced' && !used.has(p.id)), recentSet());
      if (!cand.length) continue;
      used.delete(q.id); used.add(cand[0].id);
      out[i] = cand[0]; extra -= 1;
    }
  };
  const wantL = wantLong == null ? WANT_LONG : wantLong;
  /* 초장문을 먼저 채운다. 늦게 채우면 긴 지문이 이미 자리를 다 차지해 들어갈 틈이 없다.
     초장문도 200자를 넘으므로, 긴 지문 몫(wantL)에서 초장문 수만큼 빼고 센다. */
  const wantX = Math.min(wantXLong == null ? WANT_XLONG : wantXLong, wantL);
  trim('xlong', wantX);
  fill('xlong', wantX);
  trim('long', Math.max(0, wantL - wantX));
  fill('long', Math.max(0, wantL - wantX));
  fill('mid', wantMid == null ? WANT_MID : wantMid);
  return out;
}

/* 한국사회 이해 구역의 문항 생김새를 실제 시험에 맞춘다.
   법무부 종합평가 견본의 19~38번 20문항을 세어 보면 선택지가 낱말인 문항은
   5개(25%)뿐이고 나머지 15개는 완결된 서술문이다. 그런데 우리 은행의 종합평가
   사회 계열 1,067문항은 단어형이 54%다. 그대로 뽑으면 모의고사가 실제보다
   쉬운 쪽으로 기울어, 점수가 실력보다 높게 나온다 — 하필 학습자가 가장
   힘들어하는 '선택지가 문장인 문항'에서 덜 나온다.
   그래서 뽑아 놓은 사회 계열 문항 가운데 단어형 비율을 25%에 맞춰 바꿔 끼운다.
   영역별 개수는 건드리지 않는다(같은 영역 안에서만 맞바꾼다). */
const SOCIAL_EASY_RATIO = 0.25;
function matchSocialLevel(picked, pool) {
  const social = picked.filter((q) => q.category !== '한국어');
  if (!social.length) return picked;
  const target = Math.round(social.length * SOCIAL_EASY_RATIO);
  const easy = social.filter((q) => !isHardQ(q));
  const want = easy.length - target;          // 양수면 단어형이 너무 많다
  if (!want) return picked;
  const usedIds = new Set(picked.map((q) => q.id));
  // 귀화 전용(심화) 문항은 회차마다 개수가 정해져 있으니(교재 430쪽 교체표) 빼지 않는다.
  const swappable = (q) => q.tier !== 'advanced';
  const from = shuffle((want > 0 ? easy : social.filter(isHardQ)).filter(swappable))
    .slice(0, Math.abs(want));
  const out = picked.slice();
  from.forEach((old) => {
    // 같은 영역에서, 반대 성격이면서 아직 안 쓴 문항을 찾아 바꿔 끼운다
    // 빼는 쪽만 심화를 지키고 넣는 쪽을 안 보면 심화가 10개를 넘는다
    const cand = pool.filter((q) => q.category === old.category && !usedIds.has(q.id)
      && q.tier !== 'advanced' && (want > 0 ? isHardQ(q) : !isHardQ(q)));
    if (!cand.length) return;
    const fresh = freshFirst(cand, recentSet())[0];
    out[out.indexOf(old)] = fresh;
    usedIds.delete(old.id);
    usedIds.add(fresh.id);
  });
  return out;
}

/* 지시문 한 줄로 끝나는 문항을 줄인다.
   2026-11-02. 사용자가 사전평가 모의고사를 풀고 "짧은 문제가 너무 많다" 고 했다.
   한 회차 48문항을 세어 보니 읽을 거리가 아예 없는 문항이 8개였고, 그중 6개가
   한국문화·한국사회였다 — "개천절은 몇 월 며칠입니까?" 처럼 날짜·이름을 바로 묻는
   단답 지식 문항이다. 실제 시험 39~46번은 상황이나 설명문을 하나 놓고 묻는 꼴이
   대부분이라, 그냥 뽑으면 연습이 실제보다 가볍다.
   영역별 개수는 건드리지 않는다 — 같은 영역 안에서만, 읽을 거리가 붙은 문항으로 바꾼다.
   읽을 거리가 있는지는 문제 상자를 그릴 때 쓰는 splitMode 로 본다(지시문 / 읽을 글).
   전부 없애지는 않는다. 실제 시험에도 이런 문항이 한둘은 나오고, 영역에 따라서는
   題庫에 바꿔 끼울 것이 모자랄 수도 있다. */
const BARE_OK = 2;
function matchStemBody(picked, pool) {
  const bare = (q) => !splitMode(String(q && q.q || ''));
  let extra = picked.filter(bare).length - BARE_OK;
  if (extra <= 0) return picked;
  const out = picked.slice();
  const used = new Set(out.map((q) => q.id));
  const recent = recentSet();
  for (let i = 0; i < out.length && extra > 0; i++) {
    const q = out[i];
    // 심화는 회차마다 개수가 정해져 있으니(교재 430쪽 교체표) 빼지도 넣지도 않는다
    if (!bare(q) || q.tier === 'advanced') continue;
    const cand = freshFirst(pool.filter((p) => p.category === q.category && !bare(p)
      && p.tier !== 'advanced' && !used.has(p.id)), recent);
    if (!cand.length) continue;
    used.delete(q.id); used.add(cand[0].id);
    out[i] = cand[0]; extra -= 1;
  }
  return out;
}

/* =====================================================================
   무료 체험 — 트랙마다 고정된 한 세트를 반복해서 풀 수 있다.
   문항은 public.trial_questions 에서 읽는다(로그인 불필요).
   공개 범위는 반복 횟수가 아니라 표에 들어 있는 고정 139문항이며,
   그건 Postgres 가 지킨다. 횟수는 예의상의 장치다.
   ===================================================================== */
function trialUsed(track) { return ls(K.trial + '__' + (track || activeExam), false) === true; }
function markTrialUsed(track) { save(K.trial + '__' + (track || activeExam), true); }

async function startTrialExam() {
  const track = activeExam;
  let list = [];
  try {
    toast(t('trial.loading'));
    list = await window.GwiwhaMembership.fetchTrialQuestions(track);
  } catch (e) {
    toast(t('toast.syncFail'));
    return;
  }
  if (!validTrialSet(list, track)) { toast(phaseText('updating'), 6000); return; }
  // 실제 모의고사와 같은 순서 감각: 한국어(언어)를 앞에, 나머지를 뒤에
  const KOR = ['한국어', '어휘', '문법', '읽기·이해', '대화'];
  const mc = list.filter((q) => q.type === 'mc');
  const rest = list.filter((q) => q.type !== 'mc');
  const ordered = mc.filter((q) => KOR.includes(q.category))
    .concat(mc.filter((q) => !KOR.includes(q.category)))
    .concat(rest.filter((q) => q.type === 'writing'), rest.filter((q) => q.type === 'oral'));
  markTrialUsed(track);
  startQuiz(ordered, 'mock', { trial: true });
  /* startQuiz 가 깃발을 내리므로 그 뒤에 켠다. 2026-11-07 심사에서 나왔다:
     이 깃발이 한 번 켜지면 영영 안 꺼져서, 체험이 끝난 결과 화면에서 '틀린 문제만
     다시 풀기' 를 누르고 그 몇 문항을 풀면 '무료 체험을 끝내셨습니다 · 3문항 중
     1문항 · 33점' 이 다시 떴다. 가입한 뒤 치른 진짜 모의고사에도 그대로 따라붙었다. */
  isTrialRun = true;
}

/* 체험으로 푼 시험인지 — 채점 화면에서 안내를 바꾸기 위해 본다 */
let isTrialRun = false;

/* 체험이 끝났을 때, 그 사람이 방금 만든 자기 기록으로 이야기한다.
   "회원이 되세요" 보다 "당신은 47점이고 합격선까지 13점 남았다" 가 힘이 세다. */
/* 체험 종료 화면에 적는 것은 "이 사람이 회원이 되면 실제로 받는 것"이어야 한다.
   교재에서 뽑은 실전 모의고사 세 세트(mk 156문항)는 전부 종합평가 문항이다.
   사전평가 응시자에게는 그 세트가 없으므로 그 줄을 보여 주지 않는다. */
function trialBullets(left) {
  const list = [t('trial.b1', left), t('trial.b2'), t('trial.b3'), t('trial.b5')];
  if (activeExam !== 'pre') list.push(t('trial.b4'));
  return list;
}

function renderTrialEnd(pct, correct, totalMc) {
  const box = $('trialEnd');
  if (!box) return;
  if (!isTrialRun) { box.classList.add('hidden'); return; }
  const c = catalogExam();
  const left = Math.max(0, (c.total || 0) - totalMc);
  const wrong = wrongCount();
  box.innerHTML =
    `<p class="trial-end__head">${t('trial.endHead')}</p>` +
    `<p class="trial-end__score">${t('trial.endScore', pct, correct, totalMc)}</p>` +
    (wrong ? `<p class="trial-end__wrong">${t('trial.endWrong', wrong)}</p>` : '') +
    `<ul class="trial-end__list">${trialBullets(left).map((x) => `<li>${x}</li>`).join('')}</ul>` +
    `<div class="price-box"><span class="price-box__num">${t('member.priceNum')}<span class="price-box__unit">${t('member.priceUnit')}</span></span><span class="price-box__note">${t('member.priceNote')}</span></div>` +
    `<div class="member-join__row">` +
      `<a class="member-join__mail" href="mailto:${TRIAL_MAIL}">${TRIAL_MAIL}</a>` +
      `<button class="member-join__copy" type="button" id="trialCopy">${t('member.joinCopy')}</button>` +
    `</div>`;
  box.classList.remove('hidden');
  const btn = $('trialCopy');
  if (btn) btn.addEventListener('click', () => {
    try { navigator.clipboard.writeText(TRIAL_MAIL); toast(t('member.joinCopied')); } catch {}
  });
}

async function startMockExam() {
  if (getMockSaveRaw() && !confirm(t('confirm.discardMock'))) return;
  reqFullscreen();   // 누른 동작 안에서 요청해야 받아 준다. 아래 await 뒤에서는 거부된다.
  clearMockSave();
  const cfg = exam().mock;
  let mcPool = [];
  let writingPool = [];
  let oralPool = [];
  try {
    [mcPool, writingPool, oralPool] = await Promise.all([
      fetchMemberQuestions({ type: 'mc' }),
      fetchMemberQuestions({ type: 'writing' }),
      fetchMemberQuestions({ type: 'oral' }),
    ]);
  } catch (e) {
    handleQuestionLoadFailure(e);
    return;
  }
  if (!mcPool.length) { toast(t('toast.noQ')); return; }
  let mc;
  if (cfg.ladder) {
    /* 사전평가: 번호↑=난이도↑(level 오름차순)에 한국어 영역이 앞, 문화·사회가 뒤.
       비율은 법무부 사전평가 견본(48문항)을 직접 세어 맞췄다 — 1~40번이 한국어,
       41~48번이 한국문화·한국사회로 8문항(1/6)이다. 옛 값 20%(약 10문항)보다 적다. */
    const korCats = ['어휘', '문법', '읽기·이해', '대화'];
    const all = mcPool;
    /* 사전평가 48문항의 영역 구성. 교재 제2편 실전 모의고사 다섯 회분의 번호표를
       한 회씩 세어 맞췄다. 다섯 회차가 1~48번까지 똑같았다.
         1번·3~14번  어휘 13   (반대말·비슷한 말·빈칸 낱말)
         2번·15~28번 문법 15   (조사·활용형 고르기, 틀린 곳 고르기)
         29~38번·47~48번 읽기·이해 12
         39~46번  한국문화 4 + 한국사회 4
       47~48번은 내용이 금융·선거라 사회처럼 보이지만, 다섯 회차 모두 노란 상자에
       설명문 한 편을 놓고 "다음 글의 내용과 다른 것은?" 을 묻는 읽기 문항이다.
       내용이 아니라 묻는 방식으로 갈라야 한다.

       교재에는 '대화' 영역이 따로 없다. 대화는 어휘·문법을 묻는 틀로 쓰일 뿐이다.
       그런데 우리 은행에는 대화 문항이 138개 있고(처음 뵙겠습니다 → 만나서 반갑습니다
       처럼 상황에 맞는 말 고르기), 138개 중 활용형 고르기는 6개뿐이라 내용은 어휘 쪽이다.
       그래서 어휘 몫 13을 은행 비율대로 어휘 10 · 대화 3으로 나눠 준다.

       이 쿼터를 넣기 전에는 네 영역을 한 통에 넣고 무작위로 뽑고 있었다. 그러면
       은행 비율대로 나와서 어휘가 21문항, 문법이 3문항인 회차가 생겼다. */
    const quota = { '어휘': 10, '대화': 3, '문법': 15, '읽기·이해': 10, '한국문화': 5, '한국사회': 5 };
    const byCat = {};
    all.forEach((q) => { (byCat[q.category] = byCat[q.category] || []).push(q); });
    const recent = recentSet();   // 최근 회차에 나온 문항은 뒤로 미룬다
    let picked = [];
    Object.keys(quota).forEach((cat) => {
      const want = Math.round(quota[cat] * cfg.mc / 48);
      picked = picked.concat(freshFirst(byCat[cat] || [], recent).slice(0, want));
    });
    // cfg.mc 하드코딩 금지: 쿼터 합이나 특정 영역 풀이 cfg.mc 와 어긋나도 무작위 가감으로 맞춘다
    if (picked.length < cfg.mc) {
      const got = new Set(picked.map((q) => q.id));
      picked = picked.concat(freshFirst(all.filter((q) => !got.has(q.id)), recent).slice(0, cfg.mc - picked.length));
    } else if (picked.length > cfg.mc) {
      picked = shuffle(picked).slice(0, cfg.mc);
    }
    /* 긴 지문을 실제 시험만큼 넣는다.
       2026-10-27 에 다시 셌다. 법무부 사전평가 견본 48문항을 qLen 과 같은 자로
       (공백·묶음 지시문 포함) 재어 보니 200자 이상이 8문항(31·32·35·36·37·38·47·48),
       100~199자가 4문항(5·29·30·33)이었다. 그 전까지 여기가 2·6 이어서 한 회차에
       긴 지문이 두 개밖에 안 들어갔다 — 실제의 4분의 1이다.
       이 앱 사용자가 실제 시험을 보고 와서 "읽기가 많고 길어서 한 시간이 모자랐다,
       집에서는 30분에 끝났다" 고 했다. 분량 차이가 거기서 났다.
       題庫 쪽도 긴 읽기 문항을 20개에서 62개로 늘려 8개를 채울 수 있다. */
    /* 지시문 한 줄짜리를 먼저 걷어 내고 그 다음에 길이를 맞춘다. 순서를 바꾸면
       길이로 넣어 둔 문항을 읽을 거리 맞추기가 도로 빼낼 수 있다. */
    picked = matchStemBody(picked, all);
    /* 중간 길이(100~199자)를 4에서 12로 올린다. 2026-11-02 사용자 말:
       "모의고사에 짧은 문제가 너무 많다." 48문항 가운데 100자를 넘는 것이 읽기 12문항
       뿐이고 나머지 36문항은 전부 짧았다. 어휘·문법도 실제 시험에서는 대화나 문장 속에
       들어 있는 꼴이 많으므로, 같은 영역 안에서 그런 문항으로 바꿔 끼운다.
       여덟 자리를 더 채우면 짧은 문항이 36개에서 28개로 준다.
       題庫에 중간 길이가 모자란 영역은 있는 만큼만 채우고 지나간다. */
    mc = matchPassageLength(picked, all, 8, 12);
    // 길이를 맞추며 문항이 바뀌었으므로 한국어 영역을 다시 난이도순으로 세운다
    const isKor = (q) => korCats.includes(q.category);
    mc = mc.filter(isKor).sort((a, b) => (a.level || 2) - (b.level || 2))
      .concat(mc.filter((q) => !isKor(q)));   // 문화·사회를 뒤쪽(실제 39~46번처럼)
  } else {
    /* 종합평가 객관식 36문항의 영역 구성. 근거 둘을 맞춰 정했다.
       ① 법무부가 공개한 종합평가 견본(KINAT, 38문항)은 1~18번이 한국어,
          19~38번이 한국사회 이해다. 19~38번을 영역별로 세면
          문화 4 · 법 3 · 사회 3 · 역사 3 · 정치 2 · 경제 2 · 지리 2 · 교육 1.
       ② 교재 제3편 실전 모의고사 3회분의 공통 36문항을 직접 세어 평균한 값은
          한국어 15.7 · 문화 4.3 · 법 3.0 · 사회 3.0 · 역사 3.3 · 정치 2.0 ·
          경제 2.0 · 교육 1.3 · 지리 1.3.
       둘이 거의 같아서 평균해 36에 맞췄다. 옛 쿼터는 한국어를 12로 잡고 있었는데
       두 근거 모두 16~17이라, 실제보다 언어 문항이 한참 적게 나오고 있었다. */
    const quota = { '한국어': 16, '문화': 4, '법': 3, '사회': 3, '역사': 3, '정치': 2, '경제': 2, '지리': 2, '교육': 1 };
    const all = mcPool;
    /* 귀화용은 같은 36문항 중 10문항이 귀화 전용(심화)이다. 교재 430쪽의 교체표가
       회차마다 "영주용 18번 → 귀화용 01번" 식으로 10문항을 바꾸라고 지시하고,
       바뀌는 자리는 세 회차 모두 18번 이후 — 한국사회 이해 구역이다.
       한국어 문항은 한 번도 교체되지 않는다.
       심화는 은행의 9%뿐이라 그냥 무작위로 36개를 뽑으면 3개쯤밖에 들어오지 않는다. */
    const advCount = activeExam === 'nat' ? 10 : 0;
    const isAdv = (q) => q.tier === 'advanced';
    const left = Object.assign({}, quota);
    const recent = recentSet();   // 최근 회차에 나온 문항은 뒤로 미룬다
    let picked = [];
    if (advCount) {
      // Keep category quotas while adding advanced questions; never trim language questions to compensate.
      for (const q of freshFirst(all.filter(isAdv), recent)) {
        if (picked.length >= advCount) break;
        if ((left[q.category] || 0) <= 0) continue;
        picked.push(q); left[q.category]--;
      }
    }
    const byCat = {};
    all.forEach((q) => { if (!advCount || !isAdv(q)) (byCat[q.category] = byCat[q.category] || []).push(q); });
    Object.keys(left).forEach((cat) => { picked = picked.concat(freshFirst(byCat[cat] || [], recent).slice(0, left[cat])); });
    // cfg.mc 하드코딩 금지: quota 합이나 특정 카테고리 풀이 cfg.mc와 어긋나도 비례조정 없이 무작위 가감으로 총수를 맞춘다.
    if (picked.length < cfg.mc) {
      const pickedIds = new Set(picked.map((q) => q.id));
      picked = picked.concat(freshFirst(all.filter((q) => !pickedIds.has(q.id)), recent).slice(0, cfg.mc - picked.length));
    } else if (picked.length > cfg.mc) {
      /* 그냥 잘라 내면 심화도 같이 빠져 회차마다 정해진 10개가 깨진다(교재 430쪽 교체표).
         심화는 남기고 기본 문항부터 덜어 낸다. */
      picked = shuffle(picked.filter(isAdv)).concat(shuffle(picked.filter((q) => !isAdv(q)))).slice(0, cfg.mc);
    }
    picked = matchSocialLevel(picked, all);
    /* 읽을 거리를 사전평가 쪽과 같은 꼴로 맞춘다. 2026-11-09 사용자 요청 —
       "영주·귀화 쪽에도 아주 긴 문항·중간 길이 문항을 더 넣고, 사전평가처럼
       모의고사에 배분해 달라."
       그 전에는 null 로 두어 WANT_LONG 2 · WANT_MID 7 · 초장문 0 이었다. 그 수치는
       교재와 견본을 세어 맞춘 실제 시험 비율이지만(200자 이상 3%, 100~199자 21%),
       두 가지 문제가 있었다.
       ① 종합평가 은행의 긴 지문 114개 가운데 110개가 '한국어' 영역에 있었다.
          fill() 은 같은 영역 안에서만 바꿔 끼우므로 200자 넘는 지문은 늘 한국어
          자리로만 갔다. 실제 시험의 19~38번은 그렇지 않다 — 보기 ㄱㄴㄷㄹ 꼴만
          해도 200자를 넘는다.
       ② 420자 넘는 '초장문' 이 종합평가 은행 전체에 단 1개뿐이라, 목표를 2로 올려도
          채울 수가 없었다.
       ③ 사용자는 연습이 실제보다 무겁기를 바란다("연습할 때 어려워야 시험장에서
          쉽다"). 사전평가도 같은 이유로 중간 길이를 4에서 12로 올렸다.
       그래서 8(200자 이상 총수, 그 중 초장문 2) · 중간 10 으로 올리고, 같은 날
       한국사회 이해 8개 영역에 긴 문항 56개(ln001~ln056)를 새로 넣어 fill() 이
       그 영역에서도 꺼내 쓸 수 있게 했다.

       실제 題庫로 40회차씩 돌려 재어 본 값(귀화·영주 둘 다):
         신규 문항 없이  초장문 1.0 · 긴 지문 6.0 · 중간 10.0 · 사회이해 100자↑ 5.4
         신규 문항 넣고  초장문 2.0 · 긴 지문 6.0 · 중간 10.0 · 사회이해 100자↑ 8.3
       사회이해 20문항이 "전부 짧았다" 는 것은 사실이 아니다 — 중간 길이로 5개쯤은
       들어가고 있었다. 모자랐던 것은 초장문과, 사회이해 쪽 200자 이상이다. */
    picked = matchPassageLength(picked, all, 8, 10, 2);
    // 출제 순서: 한국어 먼저(내부 셔플) → 나머지 영역(영역 간 섞어 셔플) — 사전평가 ladder(한국어 앞배치)와 일관
    const korMc = picked.filter((q) => q.category === '한국어');
    const restMc = picked.filter((q) => q.category !== '한국어');
    mc = shuffle(korMc).concat(shuffle(restMc));
  }
  const wr = pickWriting(cfg.writing, writingPool);
  const or = pickOral(cfg.oral, oralPool);
  const list = mc.concat(wr).concat(or);
  pushRecent(list.map((q) => q.id));   // 다음 회차에서 이 문항들을 뒤로 미룬다
  startQuiz(list, 'mock');
}
/* 단답형 출제 — 사전평가는 공식 49·50번과 같은 꼴(wtype:'exam')에서 먼저 뽑는다.
   공식은 "대화 + 빈 괄호" 하나뿐인데 題庫에는 괄호 안에 동사·문법을 알려 주는
   연습용(wtype:'drill')이 28개 섞여 있어, 38개에서 그냥 뽑으면 실전 꼴이 나올 확률이
   26% 밖에 안 됐다. 구술(pickOral)이 otype 으로 공식 구성을 맞추는 것과 같은 방식이다.
   exam 꼴이 모자라면 drill 로 채운다. 종합평가는 구분이 없으므로 그대로 무작위. */
function pickWriting(n, source) {
  const pool = source || byType('writing');
  const recent = recentSet();
  if (activeExam !== 'pre' || !pool.some((q) => q.wtype)) return freshFirst(pool, recent).slice(0, n);
  const real = freshFirst(pool.filter((q) => q.wtype === 'exam'), recent).slice(0, n);
  if (real.length >= n) return real;
  const got = new Set(real.map((q) => q.id));
  return real.concat(freshFirst(pool.filter((q) => !got.has(q.id)), recent).slice(0, n - real.length));
}

/* G: 구술 출제 — 사전평가는 공식 유형 구성(읽기1·이해1·대화1·듣고말하기2)을 재현한다.
   지문 읽기(read)와 그 내용 확인(comp)은 짝이라 읽기를 먼저 뽑고 이해는 같은 지문 세트에서 고른다.
   종합평가는 유형 구분이 없으므로 무작위. */
/* 2026-10-28. 종합평가 구술에도 구성을 맞춘다.
   한국이민재단 안내: 구술 5문항·약 10분·25점, "말하기·설명하기·대화하기 등으로 구성".
   그때까지 종합평가 구술 351문항에는 otype 이 하나도 붙어 있지 않아서, 모의고사가
   그냥 무작위로 다섯 개를 집었다. 다섯 개가 모두 같은 종류로 나올 수 있었다.
   더 큰 문제는 풀의 구성이었다. 222문항(63%)이 귀화 '면접심사' 꼴의 단답이다
   ("독도는 어디에 있습니까?"). 귀화용 종합평가에 합격하면 면접심사가 면제되므로
   이 시험에는 나오지 않는 형식이다. 그래서 모의고사에서는 quiz 를 뽑지 않고,
   영역별 연습과 작문·구술 연습에는 그대로 남겨 둔다. 면접을 따로 준비하는
   사람에게는 쓸모가 있으므로 문항을 지우지는 않는다.
   뽑을 수 있는 것: 설명하기 75 · 말하기 26 · 대화하기 21 (지문형 7은 예비).
   이 앱 사용자는 2026-10-26 사전평가 구술에서 25점 만점에 7.5점을 받았다.
   구술이 가장 크게 점수를 잃는 자리라, 형식만이라도 실제와 맞춰 둔다. */
function pickOralComp(n, pool, recent, of) {
  const picked = [];
  // Book-based practice: keep two comprehension questions on the same passage.
  // Use only the eligible pool supplied by the current exam (including its tier filter).
  const groups = new Map();
  for (const q of pool.filter(q => q.otype === 'passage')) {
    const parts = String(q.q || '').split(/<br\s*\/?>(?:\s*<br\s*\/?>)+/i);
    if (parts.length < 2) continue;
    const key = parts.slice(0, -1).join('<br><br>').replace(/\s+/g, ' ').trim();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(q);
  }
  const pairs = shuffle([...groups.values()].filter(g => new Set(g.map(q => q.id)).size >= 2));
  pairs.sort((a, b) => a.filter(q => recent.has(q.id)).length - b.filter(q => recent.has(q.id)).length);
  if (n >= 2 && pairs.length) picked.push(...pairs[0].slice(0, 2));
  const quota = picked.length ? { explain: 1, talk: 1, converse: 1 } : { explain: 2, talk: 2, converse: 1 };
  ['explain', 'talk', 'converse'].forEach((t) => picked.push(...of(t).slice(0, quota[t])));
  if (picked.length < n) {
    const got = new Set(picked.map((q) => q.id));
    // 모자라면 채우되 면접식 단답은 끝까지 넣지 않는다
    picked.push(...freshFirst(pool.filter((q) => !got.has(q.id) && q.otype !== 'quiz'), recent).slice(0, n - picked.length));
  }
  // Practice sequence: shared passage first, followed by independent oral questions.
  const rank = { passage: 0, explain: 1, talk: 2, converse: 3 };
  return picked.slice(0, n).sort((a, b) => (rank[a.otype] ?? 9) - (rank[b.otype] ?? 9));
}
function pickOral(n, source) {
  const pool = source || byType('oral');
  const recent = recentSet();   // 최근 회차에 나온 문항은 뒤로 미룬다
  if (!pool.some((q) => q.otype)) return freshFirst(pool, recent).slice(0, n);
  const of = (t) => freshFirst(pool.filter((q) => q.otype === t), recent);
  if (activeExam !== 'pre') return pickOralComp(n, pool, recent, of);
  // 공식 구성: 읽기1 · 이해1 · 대화1 · 듣고 말하기2.
  const quota = { read: 1, comp: 1, talk: 1, listen: 2 };
  const picked = [];
  // 읽기 지문과 그 내용 확인은 같은 set 이어야 한다. 읽기를 먼저 뽑고, 같은 set 의 이해 문항을 짝으로 고른다.
  const readPick = of('read')[0];
  if (readPick) picked.push(readPick);
  const comps = of('comp');
  const compPick = (readPick && readPick.set && comps.find((q) => q.set === readPick.set)) || comps[0];
  if (compPick) picked.push(compPick);
  ['talk', 'listen'].forEach((t) => picked.push(...of(t).slice(0, quota[t])));
  // 쿼터를 못 채웠으면(유형별 문항 부족) 남은 것으로 총수를 맞춘다
  if (picked.length < n) {
    const got = new Set(picked.map((q) => q.id));
    picked.push(...freshFirst(pool.filter((q) => !got.has(q.id)), recent).slice(0, n - picked.length));
  }
  // 실제 시험 순서: 읽기 → 이해 → 대화 → 듣고 말하기
  const rank = { read: 0, comp: 1, talk: 2, listen: 3 };
  return picked.slice(0, n).sort((a, b) => (rank[a.otype] ?? 9) - (rank[b.otype] ?? 9));
}

function resumeMock() {
  reqFullscreen();
  const s = getMockSave();
  if (!s) { clearMockSave(); showView('home'); renderHome(); return; }
  startQuiz(s.list, 'mock', { i: s.i, answers: s.answers, text: s.text, order: s.order, flags: s.flags, timeLeft: s.timeLeft, phase: s.phase, trial: s.trial });
  toast(t('toast.resumed'));
}
function onWriteInput() {
  const q = quiz.list[quiz.i];
  const val = $('writeInput').value;
  quiz.text[q.id] = val;
  $('writeCount').textContent = t('count.char', val.length);
  $('writeArea').querySelector('.write-area__meta').classList.toggle('over', !isPreWriting(q) && val.length > 200);
  renderQuestionNavigator();
  if (quiz.mode === 'mock') saveMockProgress();
}

const EXAM_PHASE_TEXT = {
 ko: {paper:'필기',mc:'객관식',writing:'작문',oral:'구술',next:'이 부분 제출 · 다음 부분 시작',confirm:'이 부분을 제출하고 다음 부분을 시작할까요? 제출 후에는 이전 답을 고칠 수 없습니다.',locked:'현재 시험 부분의 문항만 풀 수 있습니다.',trial:'고정 체험 한 세트 · 반복 가능',updating:'체험 문제를 업데이트 중입니다. 잠시 후 다시 시도해 주세요.'},
 zh: {paper:'笔试',mc:'选择题',writing:'作文',oral:'口试',next:'提交本部分，开始下一部分',confirm:'提交本部分并开始下一部分吗？提交后不能返回修改本部分答案。',locked:'现在只能作答当前考试部分的题目。',trial:'免费试做固定一套 · 可反复练习',updating:'试用题尚未更新完成，请稍后再试。'},
 vi: {paper:'Thi viết',mc:'Trắc nghiệm',writing:'Viết',oral:'Vấn đáp',next:'Nộp phần này · bắt đầu phần tiếp',confirm:'Nộp phần này và bắt đầu phần tiếp? Sau khi nộp không thể sửa câu trả lời trước.',locked:'Chỉ có thể làm phần thi hiện tại.',trial:'Một đề dùng thử cố định · làm lại tùy ý',updating:'Đề dùng thử đang được cập nhật. Vui lòng thử lại sau.'},
 th: {paper:'ข้อเขียน',mc:'ปรนัย',writing:'เขียน',oral:'ปากเปล่า',next:'ส่งส่วนนี้ · เริ่มส่วนถัดไป',confirm:'ส่งส่วนนี้และเริ่มส่วนถัดไปหรือไม่? หลังส่งจะกลับมาแก้คำตอบไม่ได้',locked:'ทำได้เฉพาะส่วนที่กำลังสอบ',trial:'ชุดทดลองคงที่หนึ่งชุด · ฝึกซ้ำได้',updating:'กำลังปรับปรุงชุดทดลอง โปรดลองอีกครั้งภายหลัง'}
};
for (const lang of Object.keys(EXAM_PHASE_TEXT)) I18N[lang]['trial.try'] = EXAM_PHASE_TEXT[lang].trial;
function validTrialSet(list, track) {
 const mc = list.filter(q => q.type === 'mc'), wr = list.filter(q => q.type === 'writing'), oral = list.filter(q => q.type === 'oral');
 if (list.some(q => q.trialVersion !== '2026-12-18') || new Set(list.map(q => q.id)).size !== list.length) return false;
 if (mc.length !== (track === 'pre' ? 48 : 36) || wr.length !== (track === 'pre' ? 2 : 1) || oral.length !== 5) return false;
 if (track === 'pre') {
  const read = oral.find(q => q.otype === 'read'), comp = oral.find(q => q.otype === 'comp');
  return wr.every(q => q.wtype === 'exam') && !!read && !!comp && read.set === comp.set && oral.filter(q => q.otype === 'talk').length === 1 && oral.filter(q => q.otype === 'listen' && q.listen).length === 2;
 }
 return wr.every(q => q.parts && q.parts.length === 4) && oral.every(q => ['passage','explain','talk','converse'].includes(q.otype));
}
function phaseText(key) { return (EXAM_PHASE_TEXT[LANG] || EXAM_PHASE_TEXT.ko)[key]; }
function questionPhase(q) { return q.type === 'oral' ? 'oral' : activeExam === 'pre' ? 'paper' : q.type; }
function phaseAllows(i) { return quiz.mode !== 'mock' || questionPhase(quiz.list[i]) === quiz.phase; }
function moveQuizTo(i) {
 if (quiz.mode === 'mock' && !phaseAllows(i)) {
   if (i === quiz.i + 1 && i > 0 && phaseAllows(i - 1)) return advanceExamPhase(true);
   toast(phaseText('locked')); return false;
 }
 quiz.i = i; renderQuestion(); return true;
}
function advanceExamPhase(ask) {
 if (!quiz || quiz.scored) return false;
 const phases = (activeExam === 'pre' ? ['paper','oral'] : ['mc','writing','oral']).filter(p => quiz.list.some(q => questionPhase(q) === p));
 const next = phases[phases.indexOf(quiz.phase) + 1];
 if (!next) { gradeMock(); return true; }
 if (ask && !confirm(phaseText('confirm'))) return false;
 quiz.phase = next; quiz.timeLeft = 600;
 quiz.i = quiz.list.findIndex(q => questionPhase(q) === next);
 startTimer(); renderQuestion(); return true;
}

function startTimer() {
  if (quiz.timer) { clearInterval(quiz.timer); quiz.timer = null; }   // 두 번 켜지지 않게
  updateTimerLabel();
  quiz.timer = setInterval(() => {
    quiz.timeLeft--;
    updateTimerLabel();
    if (quiz.timeLeft % 15 === 0) saveMockProgress(); // 남은 시간 주기적 저장
    if (quiz.timeLeft <= 0) { clearInterval(quiz.timer); toast(t('toast.timeUp')); advanceExamPhase(false); }
  }, 1000);
}
function updateTimerLabel() { const m = Math.floor(quiz.timeLeft / 60), s = quiz.timeLeft % 60; $('quizTimer').textContent = `${phaseText(quiz.phase)} ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; }

/* 최근 회차에 나온 문항을 기억해 두고 다음 회차에서 뒤로 미룬다.
   이것이 없으면 회차마다 처음부터 무작위로 뽑으므로 금방 같은 문항이 다시 나온다.
   쿼터가 영역을 좁혀 놓아서 더 심하다 — 사전평가는 문법 15문항을 264개에서,
   읽기 12문항을 180개에서 뽑고, 긴 지문 2문항은 20개뿐인 데서 뽑는다.
   실제로 재어 보니 5회차에 이미 본 문항이 30%, 10회차에는 긴 지문 2개가 모두
   본 것이었다. 기억해 두면 풀을 한 바퀴 돈 뒤에야 다시 나온다.
   트랙마다 따로 센다(ekey).

   용량은 풀 크기만큼 크게 잡는다. 400개로 해 보니 8회차쯤에서 1회차 문항이 기억에서
   밀려나 '안 본 것'으로 되살아나, 7회차부터 중복이 다시 30~50%로 올라갔다.
   1500개면 사전평가 풀(1271) 전체를 담으므로 한 바퀴를 다 돈 뒤에야 다시 나온다.
   문항 id 1500개는 15KB 정도라 localStorage 에 부담이 없다. */
const RECENT_CAP = 1500;
function recentSet() { try { return new Set(ls(ekey(K.recent), [])); } catch (e) { return new Set(); } }
function pushRecent(ids) {
  const cur = ls(ekey(K.recent), []);
  save(ekey(K.recent), cur.concat(ids).slice(-RECENT_CAP));
}
/* 안 나온 것을 앞에, 최근에 나온 것을 뒤에 둔다. 둘 다 각각 섞는다.
   풀이 모자라면 뒤쪽에서 가져오게 되므로 문항 수가 모자랄 일은 없다. */
function freshFirst(list, recent) {
  const fresh = [], used = [];
  (list || []).forEach((q) => { (recent.has(q.id) ? used : fresh).push(q); });
  return shuffle(fresh).concat(shuffle(used));
}

/* 보기가 ㉠㉡㉢㉣ 이나 (가)(나)(다)(라) 처럼 순서가 있는 기호일 때가 있다.
   읽기 문항에서 지문 안의 자리를 가리키는 보기다. 이런 보기를 섞으면
   화면에 ㉢ ㉠ ㉣ ㉡ 처럼 나와서 지문과 맞춰 보기가 어려워진다. 섞지 않는다. */
const LABEL_SETS = [
  ['㉠', '㉡', '㉢', '㉣', '㉤'],
  ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ'],
  ['(가)', '(나)', '(다)', '(라)', '(마)'],
  ['가', '나', '다', '라', '마'],
  ['①', '②', '③', '④', '⑤'],
];
function isLabelChoices(choices) {
  if (!choices || choices.length < 3) return false;
  const plain = choices.map((c) => String(c).replace(/<[^>]+>/g, '').replace(/\s+/g, ''));
  if (new Set(plain).size !== plain.length) return false;
  return LABEL_SETS.some((set) => plain.every((c) => set.indexOf(c) >= 0));
}

/* A1: 문항 i의 보기 표시 순서(표시위치→원본인덱스). 한 번 정하면 quiz 안에서 고정. */
function orderFor(i, q) {
  if (!quiz.order) quiz.order = {};
  if (!quiz.order[i]) {
    const n = (q && q.choices) ? q.choices.length : 0;
    const seq = Array.from({ length: n }, (_, k) => k);
    quiz.order[i] = (isTrialRun || isLabelChoices(q && q.choices)) ? seq : shuffle(seq);
  }
  return quiz.order[i];
}

/* 좁은 화면에서 이동표를 접어 둔다. 55문항을 펼치면 문제가 화면 절반 아래로 밀린다.
   넓은 화면은 문제 왼쪽에 따로 서 있으므로 접지 않는다. */
const NAV_NARROW = 640;
function navIsNarrow() { return window.innerWidth <= NAV_NARROW; }
function setNavCollapsed(on) {
  const nav = $('questionNavigator'); const head = $('navToggle');
  if (!nav) return;
  nav.classList.toggle('is-collapsed', !!on);
  if (!head) return;
  /* 넓은 화면에서 이 머리는 누를 수 없는 그냥 제목이다. 그런데도 button 이라
     탭 차례에 끼어들고 낭독기가 '접었다 폈다 하는 것' 으로 읽어 준다.
     접을 수 있을 때만 그렇게 알린다. */
  if (navIsNarrow()) {
    head.setAttribute('aria-expanded', on ? 'false' : 'true');
    head.removeAttribute('tabindex');
    head.removeAttribute('aria-disabled');
  } else {
    head.removeAttribute('aria-expanded');
    head.setAttribute('tabindex', '-1');
    head.setAttribute('aria-disabled', 'true');
  }
}
function toggleNav() {
  if (!navIsNarrow()) return;   // 넓은 화면에서는 머리가 그냥 제목이다
  setNavCollapsed(!$('questionNavigator').classList.contains('is-collapsed'));
}

/* 헷갈림 표시는 모의고사에서만 쓴다. 연습 모드는 바로 정답을 보여 주므로 표시할 일이 없다. */
function updateFlagBtn() {
  const btn = $('flagBtn');
  if (!btn) return;
  const on = !!(quiz && quiz.mode === 'mock');
  btn.classList.toggle('hidden', !on);
  if (!on) return;
  const marked = !!(quiz.flags && quiz.flags[quiz.i]);
  btn.classList.toggle('is-on', marked);
  /* 이름이 '헷갈림 표시' ↔ '표시 해제' 로 바뀐다. 거기에 aria-pressed 까지 붙이면
     낭독기가 "표시 해제, 선택됨" 처럼 어긋나는 둘을 읽는다. 이름만으로 충분하다. */
  btn.textContent = t(marked ? 'quiz.unflag' : 'quiz.flag');
}
function toggleFlag() {
  if (!quiz || quiz.mode !== 'mock') return;
  if (!quiz.flags) quiz.flags = {};
  if (quiz.flags[quiz.i]) delete quiz.flags[quiz.i];
  else quiz.flags[quiz.i] = true;
  updateFlagBtn();
  renderQuestionNavigator();
  saveMockProgress();
}

function isQuestionAnswered(i) {
  const q = quiz && quiz.list[i];
  if (!q) return false;
  if (q.type === 'mc') return quiz.answers[i] !== null && quiz.answers[i] !== undefined;
  return !!String(quiz.text[q.id] || '').trim();
}

function renderQuestionNavigator() {
  const nav = $('questionNavigator');
  if (!nav) return;
  const visible = !!quiz && quiz.mode === 'mock';
  nav.classList.toggle('hidden', !visible);
  if (!visible) return;
  nav.setAttribute('aria-label', t('nav.title'));   // index.html 의 영어 이름을 언어에 맞춘다
  const answered = quiz.list.reduce((n, q, i) => n + (isQuestionAnswered(i) ? 1 : 0), 0);
  $('questionNavCount').textContent = t('nav.answered', answered, quiz.list.length);
  const grid = $('questionNavGrid');
  grid.innerHTML = '';
  quiz.list.forEach((q, i) => {
    const row = document.createElement('div');
    row.className = 'omr__row';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'question-nav__item omr__no';
    if (isQuestionAnswered(i)) btn.classList.add('is-answered');
    if (quiz.flags && quiz.flags[i]) btn.classList.add('is-flagged');
    if (i === quiz.i) btn.classList.add('is-current');
    btn.textContent = String(i + 1);
    /* 눈으로는 색으로 알지만 화면 낭독기에는 색이 안 들린다. 이름에 상태를 붙인다. */
    const tags = [];
    if (isQuestionAnswered(i)) tags.push(t('nav.legendDone'));
    if (quiz.flags && quiz.flags[i]) tags.push(t('nav.legendFlag'));
    btn.setAttribute('aria-label', t('nav.question', i + 1) + (tags.length ? ', ' + tags.join(', ') : ''));
    if (i === quiz.i) btn.setAttribute('aria-current', 'true');
    btn.disabled = !phaseAllows(i);
    btn.addEventListener('click', () => {
      if (!moveQuizTo(i)) return;
      if (navIsNarrow()) setNavCollapsed(true);   // 옮겼으면 문제가 바로 보여야 한다
      /* renderQuestion 안에서 답안지를 통째로 다시 그리므로 방금 누른 버튼이 사라진다.
         키보드만 쓰는 사람은 초점을 잃고 페이지 맨 위부터 다시 탭을 눌러야 한다.
         새로 그려진 같은 번호 칸으로 초점을 옮겨 준다. */
      focusSheetRow(i);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    row.appendChild(btn);
    if (q.type === 'mc') {
      const bubbles = document.createElement('div');
      bubbles.className = 'omr__bubbles';
      /* 보기는 화면에서 섞어 보여 준다(orderFor). 그러므로 동그라미도 **표시 순서**를
         따라야 한다. 원본 인덱스로 적으면 왼쪽 선택지의 ②와 답안지의 ②가 서로 다른
         보기를 가리켜, 답안지만 보고 고친 답이 엉뚱한 보기로 들어간다. */
      orderFor(i, q).forEach((origIdx, pos) => {
        const bub = document.createElement('button');
        bub.type = 'button';
        bub.className = 'omr__bub';
        bub.textContent = NUM[pos];
        const on = quiz.answers[i] === origIdx;
        if (on) bub.classList.add('is-on');
        bub.setAttribute('aria-label', t('sheet.mark', i + 1, pos + 1));
        bub.setAttribute('aria-pressed', on ? 'true' : 'false');
        bub.disabled = !phaseAllows(i);
        bub.addEventListener('click', () => markOnSheet(i, origIdx));
        bubbles.appendChild(bub);
      });
      row.appendChild(bubbles);
    } else {
      /* 작문·구술은 고를 보기가 없다. 동그라미 자리에 무엇을 쓰는 칸인지 적고,
         글을 적어 두었으면 색을 넣는다. 번호를 누르면 그 문항으로 옮겨 간다. */
      const mark = document.createElement('span');
      mark.className = 'omr__mark' + (isQuestionAnswered(i) ? ' is-on' : '');
      mark.textContent = t(q.type === 'oral' ? 'sheet.oral' : 'sheet.writing');
      row.appendChild(mark);
    }
    grid.appendChild(row);
  });
  /* 지금 푸는 줄이 답안지 안에서 보이게 한다. 55문항이면 한 번에 스무 줄쯤만 보이는데,
     '다음' 으로 넘기다 보면 지금 줄이 칸 밖으로 밀려 어디를 푸는지 알 수 없다.
     창 전체를 굴리면 읽던 지문이 함께 움직이므로 답안지 안에서만 굴린다. */
  fitNavHeight();   // 칸 높이를 먼저 맞추고 나서 지금 줄을 가운데로 데려와야 한다
  /* 굴러가는 것은 이제 번호 격자다(답안지 칸은 세로로 쌓기만 한다 — 제출을 맨 아래에
     붙여 두려고 그렇게 바꿨다). offsetTop 은 position 을 가진 답안지 칸 기준이라
     머리 높이가 섞여 들어온다. 화면 위 좌표로 재면 그런 가정이 필요 없다. */
  /* 768px 아래에서는 줄 상자가 display:contents 라 상자가 없다(getBoundingClientRect 가
     전부 0 이다). 그대로 재면 '맨 위로 벗어났다' 로 읽혀 굴림이 0 으로 되돌아간다.
     그럴 때는 그 줄의 번호 칸을 대신 잰다. */
  const row = grid.children[quiz.i];
  const cur = (row && row.getBoundingClientRect().height) ? row : (row && row.querySelector('.omr__no'));
  if (cur && grid.scrollHeight > grid.clientHeight + 4) {
    const cr = cur.getBoundingClientRect(), gr = grid.getBoundingClientRect();
    /* 칸 밖으로 나갔을 때만 움직이고, 움직일 때는 가운데로 데려온다.
       가장자리에 붙여 놓으면 다음 한 줄만 넘겨도 또 움직인다. */
    if (cr.top < gr.top + 8 || cr.bottom > gr.bottom - 8) {
      grid.scrollTop += (cr.top - gr.top) - (gr.height - cr.height) / 2;
    }
  }
}

/* 답안지 칸이 창 아래로 걸치지 않게 높이를 맞춘다.
   칸은 sticky 라 굴리기 전에는 제자리(화면 위에서 211px쯤)에 있다가 굴리면 70px 로
   올라붙는다. CSS 의 max-height 한 줄로는 두 자리를 다 맞출 수 없어서, 굴리기 전에는
   칸 아래쪽 — 제출 단추가 붙어 있는 자리 — 이 창 밖으로 나가 있었다.
   지금 칸이 놓인 자리에서 창 바닥까지로 그때그때 맞춘다. 좁은 화면에서는 칸이 문제 위에
   접혀 있으므로 건드리지 않는다. */
function fitNavHeight() {
  const nav = $('questionNavigator');
  if (!nav) return;
  if (nav.classList.contains('hidden') || navIsNarrow()) { nav.style.maxHeight = ''; return; }
  /* 창 높이에서 sticky 로 올라붙는 자리(CSS 의 max-height)를 뺀 값이 위 한계다.
     이 한계가 없으면 늘어난다: 칸을 키우면 문서가 길어지고, 길어지면 더 굴릴 수 있고,
     더 굴리면 칸의 top 이 작아져 또 키우게 된다. 재어 보니 한 번 오갈 때마다 76px 씩
     자랐다(543 → 684 → 743 → …). 한계를 두면 문서 길이가 고정되어 멈춘다.
     한계에 걸린 뒤에도 칸 아래쪽은 창 안에 남는다 — top 이 70 이하로 내려갈수록
     칸의 바닥도 같이 올라오기 때문이다. */
  const capped = Math.round(window.innerHeight - 86);
  const fits = Math.round(window.innerHeight - nav.getBoundingClientRect().top - 14);
  /* 바닥값은 번호 두세 줄은 남기려는 것이다. 낮은 창에서는 제출이 아래 줄로 빠지고
     범례도 숨으므로(CSS @media max-height) 160 이면 칸이 창 안에 들어가면서도
     번호가 두세 줄 보인다. 240 으로 두면 낮은 창에서 칸이 창 밖으로 걸친다. */
  const want = Math.max(160, Math.min(capped, fits));
  /* 2px 안쪽이면 그냥 둔다. 높이를 줄이면 문서가 짧아지고, 그러면 브라우저가 스크롤을
     끌어올려 칸의 위치가 다시 바뀐다 — 매번 쓰면 둘이 서로를 밀며 떨린다. */
  if (Math.abs(parseFloat(nav.style.maxHeight) - want) > 2 || !nav.style.maxHeight) {
    nav.style.maxHeight = want + 'px';
  }
}
let navFitPending = false;
function queueNavFit() {
  if (navFitPending) return;
  navFitPending = true;
  requestAnimationFrame(() => { navFitPending = false; placeSubmit(); fitNavHeight(); });
}

/* 답안지 칸에 제출 단추까지 담을 만큼 창이 높은가.
   폭만 보고 정하면 안 된다. 휴대폰을 가로로 들면 852×393 처럼 폭은 넓고 세로가 짧은데,
   그 창에서 답안지에 제출을 넣으면 머리·범례·제출만으로 칸이 꽉 차 번호 격자가 0px 이
   되고(칸은 overflow:hidden 이라 번호를 아예 볼 수 없다) 제출은 창 밖으로 밀린다 —
   굴리기 전에는 누를 수 있는 제출이 화면 어디에도 없다. 그런 창에서는 아래 단추 줄에
   둔다. 거기는 화면 바닥에 붙어 있어 언제나 보인다.
   580 = 답안지가 시작하는 높이(약 210) + 고정 부분(머리·범례·제출 약 240) +
   번호 네 줄쯤(약 130). 스크롤 위치에 따라 흔들리지 않도록 창 높이만 본다. */
const NAV_SUBMIT_MIN_VH = 580;
function navCanHoldSubmit() { return !navIsNarrow() && window.innerHeight >= NAV_SUBMIT_MIN_VH; }

/* 제출 단추의 자리. 넓고 높은 화면에서는 답안지 맨 아래(실제 시험장과 같다),
   그 밖에는 아래 단추 줄 위에 둔다.
   단추는 하나뿐이고 자리만 옮긴다 — 둘로 늘리면 같은 id 가 두 번 생긴다. */
function placeSubmit() {
  const btn = $('submitBtn');
  if (!btn) return;
  const inNav = !!quiz && quiz.mode === 'mock' && navCanHoldSubmit();
  const slot = inNav ? $('navSubmitSlot') : $('footSubmitSlot');
  if (slot && btn.parentElement !== slot) slot.appendChild(btn);
}

/* 답안지에서 바로 답을 표시한다.
   누른 줄로 문제도 함께 옮긴다 — 왼쪽에 보이는 문제와 방금 표시한 줄이 어긋나면
   무엇에 답했는지 알 수 없다. 같은 줄을 누른 보통의 경우에는 아무것도 움직이지 않는다. */
function markOnSheet(i, origIdx) {
  if (!quiz || quiz.scored) return;
  if (!phaseAllows(i)) return;
  quiz.i = i;
  quiz.answers[i] = origIdx;
  renderQuestion();
  const row = $('questionNavGrid').children[i];
  const on = row && row.querySelector('.omr__bub.is-on');
  if (on) on.focus();
}
/* 다시 그린 뒤 같은 번호 칸으로 초점을 돌려준다. 줄이 div 라 children[i] 자체는
   누를 수 있는 것이 아니다. */
function focusSheetRow(i) {
  const row = $('questionNavGrid').children[i];
  const no = row && row.querySelector('.omr__no');
  if (no) no.focus();
}

/* 실제 시험은 전체화면이다(사용자가 2026-10-26 사전평가에서 본 화면).
   브라우저는 누른 동작 안에서 요청해야 전체화면을 받아 준다. 모의고사를 시작하는
   함수는 문항을 await 로 받아 오므로 그 뒤에 요청하면 거부된다 — 그래서 누름 직후에
   한 번 요청하고, 거부되거나 ESC 로 빠져나오면 그대로 둔다. 다시 붙잡지 않는다.
   아이폰 사파리는 이 기능이 아예 없다. 조용히 넘어간다. */
function fsOn() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function reqFullscreen() {
  const el = document.documentElement;
  const fn = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!fn) return;
  try { const p = fn.call(el); if (p && p.catch) p.catch(() => {}); } catch (e) {}
}
function exitFullscreen() {
  const fn = document.exitFullscreen || document.webkitExitFullscreen;
  if (!fn) return;
  try { const p = fn.call(document); if (p && p.catch) p.catch(() => {}); } catch (e) {}
}
function toggleFullscreen() { if (fsOn()) exitFullscreen(); else reqFullscreen(); }
function updateFsBtn() {
  const b = $('fsBtn');
  if (!b) return;
  const on = fsOn();
  b.textContent = t(on ? 'quiz.fullOff' : 'quiz.full');
  b.setAttribute('aria-pressed', on ? 'true' : 'false');
}

/* 시험지처럼 보이게 한다. 교재의 시험지는 지시문 한 줄을 위에 두고 지문은 옅은 색
   상자에 담는데, 우리는 둘을 한 덩어리로 붙여 내보내고 있었다. 200자가 넘는 지문이
   줄글로 이어지면 어디까지가 묻는 말이고 어디부터가 읽을 글인지 한눈에 안 들어온다.
   문항 데이터는 지시문과 지문을 <br><br> 로 갈라 두었다(지문이 있는 739문항 전부,
   네 언어 모두 갈라져 있다). 갈라져 있지 않으면 예전처럼 한 덩어리로 그린다. */
const STEM_SEP = '<br><br>';
/* 문항은 토막이 하나에서 넷까지 있다(객관식 2,725문항 기준 1토막 1,986 · 2토막 678 ·
   3토막 60 · 4토막 1). 세 토막짜리는 '읽어라 / 지문 / 무엇을 묻는가' 순서다.
   묻는 말까지 노란 상자에 넣으면 지문의 일부처럼 보이므로 상자 밖 아래에 따로 둔다. */
function plainLen(html) { return String(html || '').replace(/<[^>]+>/g, '').trim().length; }
function plainOf(html) { return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }

/* 지시문 끝에 붙는 말들. 이 말로 끝나는 첫 줄은 '묻는 말' 이고 그 아래가 읽을 내용이다. */
const ASK_MARK = ['고르십시오', '고르세요', '고르시오', '답하세요', '답하시오', '답하십시오',
                  '무엇입니까', '것을 고르', '알맞은 것', '쓰세요', '쓰십시오', '것은?',
                  /* 작문 13문항이 '채우세요'·'완성하세요' 로 끝난다. 이 말이 빠져 있어서
                     지시문이 지문으로 오해받아 노란 상자 안으로 들어가 있었다.
                     같은 꼴인 pa-wri033('쓰세요')은 상자 밖으로 나와 있어 둘이 달라 보였다. */
                  '채우세요', '채우십시오', '완성하세요', '완성하십시오'];
function looksLikeAsk(seg) {
  const t = plainOf(seg);
  return !!t && ASK_MARK.some((m) => t.indexOf(m) >= 0);
}
/* 지시문 아래가 '(밑줄 부분은 각 보기의 마지막 서술어입니다.)' 처럼 통째로 괄호에 싸인
   덧붙임이면 읽을 글이 아니다. 상자에 넣으면 지문인 줄 알게 된다. 은행에 5문항 있다. */
function isSideNote(seg) {
  const t = plainOf(seg);
  return (t.startsWith('(') && t.endsWith(')')) || t.startsWith('※');
}

/* 어떻게 가를지는 **한국어를 보고** 정한다. 번역에도 같은 자리로 가른다.
   번역이 스스로 판단하게 두면 안 된다 — 지시문 표시(고르십시오 …)는 한국어에만 있어서
   중국어·베트남어·태국어는 늘 '못 가름' 이 되고, 그러면 한국어까지 상자가 사라진다. */
const OPEN_Q = /[\u201c"]/;
function splitMode(koRaw) {
  const raw = String(koRaw || '');
  if (raw.indexOf(STEM_SEP) >= 0) return 'double';
  const at = raw.indexOf('<br>');
  if (at >= 0) {
    if (looksLikeAsk(raw.slice(0, at)) && !isSideNote(raw.slice(at + 4))) return 'single';
    /* 지시문 없이 대화만 있는 문항이 111개 있다(pa-dia001 '가: … 나: …').
       가를 지시문이 없으니 통째로 상자에 담는다. 그래야 같은 대화 문항끼리 같아 보인다. */
    if (!looksLikeAsk(raw.slice(0, at))) return 'bare';
  }
  /* 한 줄 안에서 따옴표로 읽을 문장을 감싼 문항이 204개 있다
     (kr01 '다음 빈칸에 들어갈 가장 알맞은 말은? "운동을 꾸준히 하면 건강이 ___."').
     따옴표 앞이 지시문, 따옴표부터가 읽을 내용이다. */
  if (splitQuote(raw)) return 'quote';
  return null;
}
/* 첫 따옴표 앞을 지시문, 따옴표부터 끝까지를 내용으로 본다.
   따옴표가 맨 앞이거나 닫히지 않으면 가르지 않는다(은행에 18문항). */
function splitQuote(text) {
  const raw = String(text || '');
  const m = OPEN_Q.exec(raw);
  if (!m || m.index === 0) return null;
  /* 닫는 따옴표가 글 맨 끝이 아니라 가운데 있고 뒤에 묻는 말이 더 붙는 문항이 14개 있다
     (g007 '다음 문장을 읽고 답하세요. "민수 씨는 …" 민수 씨가 …?').
     그때는 따옴표 안이 읽을 글, 그 뒤가 묻는 말이다. */
  const close = Math.max(raw.lastIndexOf('"'), raw.lastIndexOf('\u201d'));
  if (close <= m.index) return null;
  const head = raw.slice(0, m.index).trim();
  const body = raw.slice(m.index, close + 1).trim();
  const ask = raw.slice(close + 1).trim();
  if (plainLen(head) < 4 || plainLen(body) < 8) return null;
  return { stem: head, body: body, ask: ask };
}
function splitStem(text, mode, forceFlip) {
  const raw = String(text || '');
  if (mode === 'single') {
    const at = raw.indexOf('<br>');
    if (at < 0) return null;
    return { stem: raw.slice(0, at), body: raw.slice(at + 4), ask: '', flipped: false };
  }
  if (mode === 'bare') return { stem: '', body: raw, ask: '', flipped: false };
  if (mode === 'quote') { const r = splitQuote(raw); return r ? Object.assign(r, { flipped: false }) : null; }
  const parts = raw.split(STEM_SEP);
  if (parts.length < 2) return null;
  /* 거의 모든 문항이 '지시문 / 지문' 순서지만(2토막 678문항 중 669), 안내문을 먼저 놓고
     "위 안내에 따라 …는?" 으로 나중에 묻는 문항이 있다. 그대로 가르면 묻는 말이
     노란 상자 안으로 들어간다. 앞이 훨씬 길고 뒤가 물음표로 끝나면 순서를 뒤집어 읽는다.

     2026-11-03. 이 판단을 번역문이 따로 내리게 두면 안 된다.
     사용자가 중국어로 풀다가 "이 문제는 왜 중국어가 없냐" 고 물어 왔다. 온돌 지문
     문항이었는데, 한국어는 뒤집혀 '지문 / 묻는 말' 로 갈렸고 중국어는 안 뒤집혀
     '지문 / 묻는 말' 이 '지시문 / 지문' 으로 갈렸다. 그래서 노란 상자에는 한국어 지문과
     중국어 '묻는 말' 이 나란히 놓이고, 중국어 지문은 상자 위 번호 옆으로 밀려났다.
     까닭은 물음표다 — 題庫의 중국어는 전각 문장부호를 쓰므로(。）？) ASCII '?' 로
     끝나지 않고, 태국어는 물음표를 아예 쓰지 않는다. 길이 비율도 언어마다 다르다.
     가르는 방법은 한국어가 정하고 번역은 그 결정을 그대로 받는다(forceFlip).
     혼자 설 때를 위해 물음표 검사에 전각 ？ 도 넣는다. */
  const flip = (forceFlip === undefined)
    ? (parts.length === 2 && plainLen(parts[0]) > plainLen(parts[1]) * 2
       && /[?？]$/.test(plainOf(parts[1])))
    : (!!forceFlip && parts.length === 2);
  if (flip) return { stem: '', body: parts[0], ask: parts[1], flipped: true };
  return { stem: parts[0], body: parts.slice(1, -1).join(STEM_SEP) || parts[1], ask: parts.length > 2 ? parts[parts.length - 1] : '', flipped: false };
}
/* 지문에 딸린 어휘 노트. 공식 견본 읽기 지문을 세어 보니 題庫에 한 번도 안 나오는 낱말이
   지문 한 편에 4~6개씩 있었다(템플스테이·발우공양·순차 가동 …). 분량이 아니라 이 낱말들이
   읽기를 막는다. 기본값은 접어 둔다 — 실제 시험에는 없으니 먼저 맨몸으로 읽어 보고,
   막히면 그때 펼치라는 뜻이다. 한국어로만 보는 중이면 보여 줄 뜻이 없으므로 그린지 않는다. */
function glossHtml(q) {
  const list = Array.isArray(q && q.gloss) ? q.gloss : null;
  if (!list || !list.length) return '';
  const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const rows = list.map((g) => {
    const mean = (LANG === 'ko') ? (g.ko || '') : (g[LANG] || g.ko || '');
    if (!mean) return '';
    return `<span class="gloss__item"><b>${esc(g.w)}</b> ${esc(mean)}</span>`;
  }).filter(Boolean).join('');
  if (!rows) return '';
  return `<details class="gloss"><summary>${t('gloss.title')}</summary><div class="gloss__body">${rows}</div></details>`;
}

/* showNo 는 모의고사 풀이 화면에서만 참이다. 오답 노트·결과 해설·작문 연습도 같은 함수를
   써야 한 문항이 화면마다 다르게 보이지 않는다(200자 지문이 굵은 줄글로 나오던 곳들). */
function questionHtml(q, showNo) {
  const koRaw = qLabel(q.q);
  const trRaw = qLabel(gl(q, 'q'));
  const mode = splitMode(koRaw);
  const ko = mode ? splitStem(koRaw, mode) : null;
  /* 번역은 한국어와 같은 자리로, 같은 순서로 가른다. 스스로 판단하게 두면
     물음표 모양과 길이 비율이 언어마다 달라 토막의 역할이 어긋난다(splitStem 주석). */
  const tr = (mode && trRaw) ? splitStem(trRaw, mode, ko ? ko.flipped : undefined) : null;
  const no = showNo ? `<span class="question-box__no">${quiz.i + 1}</span>` : '';
  const head = (a, b) => `<div class="question-box__stem">${no}<span>${bi(a, b)}</span></div>`;
  const box = (a, b) => `<div class="question-box__passage">${bi(a, b)}</div>`;
  /* 한국어와 번역의 줄바꿈 자리가 다르면 지시문과 내용이 어긋나게 짝지어진다.
     같은 방식으로 갈랐을 때 토막 수가 같아야 한다. */
  const marks = (t) => (mode === 'single' || mode === 'bare'
    ? 'S' + (String(t).match(/<br>/g) || []).length
    : mode === 'quote' ? 'Q'
    : 'D' + String(t).split(STEM_SEP).length);
  const same = !trRaw || (tr && marks(koRaw) === marks(trRaw));
  /* 가를 수 없는 문항(한 줄짜리 질문, 번역과 줄바꿈이 어긋나는 것)도 상자에 담는다.
     소유자 요청: 상자가 있는 문항과 없는 문항이 섞이면 화면이 들쭉날쭉해 보인다.
     읽는 자리를 상자가 늘 잡아 주는 편이 눈이 덜 피로하다. */
  if (!ko || !same) return (no ? head('', '') : '') + box(koRaw, trRaw) + glossHtml(q);
  let out = (ko.stem || no) ? head(ko.stem, tr ? tr.stem : '') : '';
  out += box(ko.body, tr ? tr.body : '');
  out += glossHtml(q);
  if (ko.ask) out += `<div class="question-box__ask">${bi(ko.ask, tr ? tr.ask : '')}</div>`;
  return out;
}

function renderQuestion() {
  const q = quiz.list[quiz.i];
  const total = quiz.list.length;
  const isWriting = q.type !== 'mc';

  $('quizProgress').textContent = `${quiz.i + 1} / ${total}`;
  $('progressFill').style.width = `${((quiz.i + 1) / total) * 100}%`;
  if (quiz.mode !== 'mock') $('quizCat').textContent = catName(q.category);

  if (quiz.mode === 'mock') {
    const countOf = (ty) => quiz.list.filter((x) => x.type === ty).length;
    const doneOf = (ty) => quiz.list.slice(0, quiz.i + 1).filter((x) => x.type === ty).length;
    if (q.type === 'mc') $('examBanner').textContent = t('banner.mc', quiz.i + 1, countOf('mc'));
    else if (q.type === 'writing') $('examBanner').textContent = writingBanner(q, doneOf('writing'), countOf('writing'));
    else $('examBanner').textContent = t('banner.oral', doneOf('oral'), countOf('oral'));
  }
  renderQuestionNavigator();

  $('questionBox').innerHTML = q.type === 'oral'
    ? oralQuestionHtml(q, quiz.mode === 'mock') + (q.model && q.otype !== 'read' ? `<details class="oral-answer" open><summary>${oralUi('answer')}</summary><div class="writing-card__model">${bi(q.model, gl(q, 'model'))}</div></details>` : '')
    : questionHtml(q, quiz.mode === 'mock');

  const chosen = quiz.answers[quiz.i];
  const showAnswer = quiz.graded && !isWriting && chosen !== null;

  $('choices').classList.toggle('hidden', isWriting);
  $('writeArea').classList.toggle('hidden', !isWriting);

  if (isWriting) {
    const ta = $('writeInput');
    const isOral = q.type === 'oral';
    ta.placeholder = isOral ? t('write.phOral') : writingPlaceholder(q, 'write.phWrite');
    ta.value = quiz.text[q.id] || '';
    const meta = $('writeArea').querySelector('.write-area__meta');
    meta.style.display = isOral ? 'none' : '';
    $('writeCount').textContent = t('count.char', ta.value.length);
    meta.classList.toggle('over', !isPreWriting(q) && ta.value.length > 200);
    const limitLabel = meta.querySelector('[data-i18n="writeCount.suffix"]');
    if (limitLabel) limitLabel.hidden = isPreWriting(q);
    $('feedback').classList.add('hidden');
  } else {
    // A1: 보기 순서 셔플 — 화면 표시만 섞고, 저장·판정은 원본 인덱스 기준.
    const order = orderFor(quiz.i, q);       // 표시위치 → 원본인덱스
    const cwrap = $('choices');
    cwrap.innerHTML = '';
    order.forEach((origIdx, pos) => {
      const c = q.choices[origIdx];
      const b = document.createElement('button');
      b.className = 'choice';
      const czh = glc(q, origIdx);
      b.innerHTML = `<span class="choice__num">${NUM[pos]}</span><span>${bi(c, czh)}</span>`;
      if (chosen === origIdx) b.classList.add('is-selected');
      if (showAnswer) { b.disabled = true; if (origIdx === q.answer) b.classList.add('is-correct'); else if (origIdx === chosen) b.classList.add('is-wrong'); }
      b.addEventListener('click', () => onChoose(origIdx));
      cwrap.appendChild(b);
    });
    const fb = $('feedback');
    if (showAnswer) {
      const ok = chosen === q.answer;
      const ansPos = order.indexOf(q.answer);       // 정답의 표시 위치로 번호 라벨 재부여
      const head = ok ? t('fb.correct') : t('fb.wrong', NUM[ansPos] + ' ' + q.choices[q.answer]);
      fb.className = 'feedback' + (ok ? '' : ' is-wrong');
      fb.innerHTML = `<strong>${head}</strong>${bi(renumber(q.explanation || '', order), renumber(gl(q, 'explanation'), order))}`;
      fb.classList.remove('hidden');
    } else { fb.classList.add('hidden'); }
  }

  updateFlagBtn();

  // G: 듣고 말하기 재생기 — listen 대본이 있는 구술 문항에서만
  const lc = $('listenCard');
  stopSpeak();
  lc.classList.toggle('hidden', !hasListen(q));
  if (hasListen(q)) { lc.innerHTML = listenCardHtml(q); wireListen(lc, q); }

  /* 구술 문항 읽어 주기 — 대본이 있는 문항은 바로 위 재생기가 맡으므로 건너뛴다.
     문항을 넘길 때마다 다시 그리므로 단추 글자('다시 듣기')도 함께 되돌아간다.
     소리는 위의 stopSpeak() 가 이미 끊었다. */
  /* 널 가드 — #qSpeakRow 는 v104 에서 index.html 에 새로 들어간 자리다. app.js 만 먼저
     올라가고 index.html 이 브라우저 HTTP 캐시(GitHub Pages 가 max-age=600 을 보낸다)에서
     옛것으로 오면 여기서 TypeError 가 나고, 그 아래가 통째로 안 돈다 —
     #wongojiCard · 이전/다음/제출 단추 · placeSubmit() · saveMockProgress() 까지.
     시험 중간 저장이 끊기면 앱을 닫았을 때 이어 풀 자리를 잃는다. 한 줄로 막는다. */
  const qs = $('qSpeakRow');
  if (qs) {
    qs.innerHTML = hasListen(q) ? '' : qSpeakHtml(q);
    qs.classList.toggle('hidden', !qs.innerHTML);
    if (qs.innerHTML) wireQSpeak(qs, q);
  }

  // E: 원고지 작성법 카드 — 종합평가(nat/perm) 작문 문항에서만(사전평가는 단답형이라 무관)
  const wg = $('wongojiCard');
  const showWongoji = q.type === 'writing' && (activeExam === 'nat' || activeExam === 'perm');
  wg.classList.toggle('hidden', !showWongoji);
  if (showWongoji) { wg.innerHTML = wongojiCardHtml(); wireWongojiToggle(wg); }

  const last = quiz.i === total - 1;
  $('prevBtn').classList.toggle('hidden', quiz.mode !== 'mock' || quiz.i === 0);
  if (quiz.mode === 'mock') {
    $('nextBtn').classList.toggle('hidden', last);
    $('nextBtn').disabled = false; $('nextBtn').style.opacity = '1'; $('nextBtn').textContent = t('quiz.next');
    /* 제출 단추는 첫 문항부터 보여 둔다. 마지막 문항에서만 나타나면 한 문항만 풀고
       끝내려 해도 55번까지 눌러 넘겨야 한다. 실제 시험장 화면에도 제출은 늘 떠 있다.
       끝 문항에서만 주된 색을 입혀, 그 전에는 '다음' 이 눈에 먼저 들어오게 한다. */
    const sub = $('submitBtn');
    sub.classList.remove('hidden');
    sub.classList.toggle('btn--primary', last);
    sub.classList.toggle('btn--ghost', !last);
    placeSubmit();
  } else {
    $('nextBtn').classList.toggle('hidden', false);
    $('nextBtn').textContent = last ? t('quiz.result') : t('quiz.next');
    $('nextBtn').disabled = chosen === null;
    $('nextBtn').style.opacity = chosen === null ? '.5' : '1';
    $('submitBtn').classList.add('hidden');
  }

  if (quiz.mode === 'mock') saveMockProgress(); // 답 선택·이동 시마다 중간 저장
  else if (quiz.mode === 'practice') savePracticeProgress();
}

function onChoose(idx) {
  const already = quiz.answers[quiz.i];
  if (quiz.graded && already !== null) return;
  quiz.answers[quiz.i] = idx;
  if (quiz.graded) { const q = quiz.list[quiz.i]; const ok = idx === q.answer; recordAnswer(q, ok); if (!ok) addWrong(q.id); else removeWrong(q.id); }
  renderQuestion();
}
function nextQuestion() {
  if (!quiz || quiz.scored) return;   // 채점이 끝난 시험에서는 아무 일도 하지 않는다
  if (quiz.mode !== 'mock' && quiz.answers[quiz.i] === null) return;
  if (quiz.i < quiz.list.length - 1) { moveQuizTo(quiz.i + 1); }
  else { if (quiz.mode === 'mock') gradeMock(); else finishPractice(); }
}
function prevQuestion() { if (quiz.i > 0) moveQuizTo(quiz.i - 1); }

function finishPractice() {
  clearPracticeSave(); // 끝까지 풀면 중간 저장 삭제
  let correct = 0;
  quiz.list.forEach((q, i) => { if (quiz.answers[i] === q.answer) correct++; });
  renderResult(quiz.list, quiz.answers, correct, { isMock: false, totalMc: quiz.list.length });
}
function gradeMock() {
  // 이미 채점한 시험을 다시 채점하지 않는다.
  // 다시 불리면 학습 통계에 같은 점수가 한 줄 더 쌓이고, 결과 화면이 다시 그려지면서
  // 읽던 자리를 잃는다(맨 위로 올라간다).
  if (quiz.scored) { showView('result'); return; }
  quiz.scored = true;
  if (quiz.timer) { clearInterval(quiz.timer); quiz.timer = null; }
  clearMockSave(); // 채점 완료 → 중간 저장 삭제
  mockSelfGrade = {}; // 새 채점 → 작문·구술 자가채점 초기화
  mockGradeSnap = {};  // 적용 내역도 함께 비운다(회차가 바뀌면 되돌릴 일이 없다)
  const totalMc = quiz.list.filter((q) => q.type === 'mc').length;
  let correct = 0;
  quiz.list.forEach((q, i) => {
    if (q.type !== 'mc') return;
    const ok = quiz.answers[i] === q.answer;
    if (ok) correct++;
    recordAnswer(q, ok);
    if (quiz.answers[i] === null || !ok) addWrong(q.id); else removeWrong(q.id);
  });
  const pct = totalMc ? Math.floor((correct / totalMc) * 100) : 0;
  const hist = ls(ekey(K.history), []);
  hist.unshift({ date: new Date().toISOString(), correct, total: totalMc, pct });
  save(ekey(K.history), hist.slice(0, 30));
  document.body.classList.remove('exam-mode');
  renderResult(quiz.list, quiz.answers, correct, { isMock: true, totalMc });
}

/* =====================================================================
   작문 자동 채점 — 내용 기반
   - 사전평가(단답형): 문항에 실린 accept/nearMiss 와 대조. 정답이 확정적이라 사실상 정확하다.
   - 종합평가(200자 서술): 규칙 기반 루브릭 근사치. 사람 채점을 대신하지 못한다.
   문항에 채점 데이터(accept·parts)가 없으면 null 을 돌려주고 기존 자가채점으로 남는다.

   기준선은 이 책들의 모범답안 42건으로 맞췄다. 모범답안이 만점권에 들지 않으면
   그건 학습자가 아니라 채점기가 틀린 것이다. (글자수 134~173·중앙 153, 종결 99.5%가 니다/니까)
   ===================================================================== */

/* 대조용 정규화: 태그·공백·문장부호를 걷어낸다. 맞춤법은 건드리지 않는다. */
function wsNorm(s) {
  return String(s == null ? '' : s)
    .replace(/<[^>]*>/g, '')
    .replace(/[\s　]+/g, '')
    .replace(/[.,!?~…·、。'"“”‘’`()（）\[\]{}:;/\\-]+/g, '')
    .toLowerCase();
}

/* 원고지 글자 수 — 공백은 세지 않는다. */
function wsChars(s) {
  return String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/[\s　]+/g, '').length;
}

/* 원고지 max칸까지만 남긴다. 공백은 칸을 세지 않으므로 그대로 통과시킨다. */
function wsClip(s, max) {
  let out = '', cnt = 0;
  for (const ch of String(s == null ? '' : s)) {
    if (/[\s　]/.test(ch)) { out += ch; continue; }
    if (cnt >= max) break;
    out += ch; cnt++;
  }
  return out;
}

/* 문장 분리 — 종결부호가 없으면 줄바꿈으로도 끊는다.
   인용부호 안의 종결부호에서 자르면 안 된다. '늘 건강하세요. 정말 고맙습니다"라고 말씀드렸습니다'는
   한 문장인데 잘라 버리면 앞 조각이 해요체로 잡혀 문체가 섞인 것처럼 보인다. */
function wsSentences(s) {
  const MASK = '\u0001';
  const x = String(s == null ? '' : s)
    .replace(/<[^>]*>/g, '')
    .replace(/[“"]([^“”"]*)[”"]|[‘']([^‘’']*)[’']/g, (m) => m.replace(/[.!?。]/g, MASK));
  return x.split(/(?<=[.!?。])\s*|\n+/)
    .map((y) => y.split(MASK).join('.').trim())
    .filter((y) => y.length > 1);
}

/* 문장 하나의 종결 문체.
   격식체는 '-ㅂ니다'가 앞 음절에 붙어 버려서(엽니다·다릅니다) 자모로 찾으면 안 잡힌다.
   실제 표면형은 언제나 '니다/니까'로 끝나므로 그것으로 본다.
   '-다'로 끝나는 한다체(문어체)는 반말이 아니다. 법무부 영주용 견본 모범답안이 문어체라
   시험 답안으로 정당하다. 반말(해체)은 '-어/-아/-야/-지' 계열만 가리킨다. */
function wsStyleOf(sent) {
  const s = String(sent || '').replace(/[\s　.,!?~…·。'"“”‘’)\]]+$/g, '');
  if (!s) return null;
  if (/(니다|니까)$/.test(s)) return 'formal';   // 합쇼체
  if (/(요|죠)$/.test(s)) return 'polite';       // 해요체
  if (/다$/.test(s)) return 'plain';             // 한다체(문어체)
  return 'casual';                               // 해체 반말
}

/* ── 사전평가 단답형 ─────────────────────────────────────────────────
   학습자가 빈칸만 썼든 문장 전체를 옮겨 썼든 잡히도록 부분문자열로 본다.
   짧은 쪽이 먼저 걸리면 안 된다: accept '피곤해도'가 nearMiss '피곤해도요'의 앞부분이라
   앞에서부터 찾으면 구어형이 만점이 된다. 그래서 양쪽을 합쳐 가장 긴 일치를 고른다. */
function wsScorePre(q, text) {
  const acc = (q.accept || []).map(wsNorm).filter(Boolean);
  if (!acc.length) return null;                       // 채점 데이터 없음 → 자가채점 유지
  const norm = wsNorm(text);   // 이름을 t 로 두면 i18n 함수 t() 를 가린다
  if (!norm) return { frac: 0, why: 'empty', matched: '' };
  // New contextual blanks use exact answers or a complete permitted answer sentence.
  // Keep the legacy substring behavior for older questions.
  if (q.matchMode === 'exactBlank') {
    const matches = (answer) => norm === wsNorm(answer) ||
      (q.answerFrames || []).some(frame => norm === wsNorm(frame.replace('{answer}', answer)));
    const accepted = (q.accept || []).find(matches);
    if (accepted) return { frac: 1, why: 'accept', matched: accepted };
    const near = (q.nearMiss || []).find(matches);
    return near ? { frac: 0.5, why: 'near', matched: near } : { frac: 0, why: 'miss', matched: '' };
  }
  const near = (q.nearMiss || []).map(wsNorm).filter(Boolean);
  let best = null;
  acc.forEach((a) => { if (norm.includes(a) && (!best || a.length > best.s.length)) best = { s: a, frac: 1, why: 'accept' }; });
  near.forEach((a) => { if (norm.includes(a) && (!best || a.length > best.s.length)) best = { s: a, frac: 0.5, why: 'near' }; });
  return best ? { frac: best.frac, why: best.why, matched: best.s } : { frac: 0, why: 'miss', matched: '' };
}

/* 연결·대조 표현 — 네 갈래를 한 편의 글로 이었는지 보는 표지. */
const WS_CONN = /(그리고|하지만|그러나|그래서|그런데|또한|또|반면|다만|특히|이처럼|게다가|때문|덕분|지만|으며|하며|면서|아서|어서|여서|되어|니까|으니|는데|은데|ㄴ데|거나|으면|이면|아니라|뿐만|보다|처럼|같이|위해|통해)/;

/* ── 종합평가 200자 서술 ─────────────────────────────────────────────
   공식으로 확인되는 배점은 '작문형 10점 = 4문항 × 2.5점'뿐이다(한국이민재단 배점표).
   내용/어휘·문법/분량으로 10점을 쪼개는 세부 기준은 법무부 비공개다
   (기본소양 평가관리 규정 제4조② 별표3 + 제12조② '별표와 별지는 공개하지 아니한다').
   그래서 점수는 공식 단위인 '소주제 하나당 2.5점'만 따르고, 우리가 지어낸 가중치는 쓰지 않는다.
   분량·문체·제목은 점수에서 빼지 않고 '점검 항목'으로만 보여 준다.

   한계: 표지어 매칭은 그 소주제를 '건드렸는지'만 본다. 어휘를 늘어놓기만 해도 통과하므로
   실제보다 후하게 나온다. 분량 상한으로 최소한의 방어만 건다. */
function wsScoreNat(q, text) {
  const parts = q.parts || [];
  if (!parts.length) return null;                     // 채점 데이터 없음 → 자가채점 유지
  const raw = String(text == null ? '' : text).replace(/<[^>]*>/g, '').trim();
  const n = wsChars(raw);
  if (!n) return { frac: 0, pts: 0, max: 10, empty: true, hits: parts.map(() => false), chars: 0, sentences: 0, checks: [] };
  // 실제 시험지는 200칸 원고지 1장이 물리적 상한이다. 넘긴 부분은 애초에 쓸 자리가 없으므로
  // 감점하는 대신 아예 없는 것으로 보고 200칸까지만 채점한다.
  const over = n > 200;
  const body = over ? wsClip(raw, 200) : raw;
  const norm = wsNorm(body);   // 이름을 t 로 두면 i18n 함수 t() 를 가린다

  const hits = parts.map((p) => (p.anyOf || []).some((k) => {
    const kk = wsNorm(k);
    return kk && norm.includes(kk);
  }));
  const nHit = hits.filter(Boolean).length;

  // 분량 상한 — 40자로 네 갈래를 다 다뤘을 리는 없다. 표지어만 흩뿌린 답안을 막는 최소 방어.
  const g = Math.min(n, 200);
  const cap = g >= 130 ? 10 : (g >= 100 ? 7.5 : (g >= 70 ? 5 : (g >= 40 ? 2.5 : 0)));
  const pts = Math.min(nHit * (10 / parts.length), cap);

  // ── 점검 항목: 점수에 넣지 않는다. 규칙으로 확실한 것만 단정한다. ──
  const sents = wsSentences(body);
  const st = sents.map(wsStyleOf).filter(Boolean);
  const cnt = { formal: 0, polite: 0, plain: 0, casual: 0 };
  st.forEach((x) => { cnt[x]++; });
  const mixed = Object.values(cnt).filter((x) => x > 0).length > 1;
  const top = Object.keys(cnt).reduce((a, b) => (cnt[b] > cnt[a] ? b : a), 'formal');
  // 공식 지시는 '제목 생략, 본문만'. 첫 줄이 짧고 종결어미가 없으면 제목을 쓴 것으로 본다.
  const first = (body.split(/\n/)[0] || '').trim();
  const titled = sents.length > 1 && first.length > 0 && first.length <= 20 && !/[.!?]$/.test(first) && wsStyleOf(first) === 'casual';
  // 표시 문자열은 만들지 않는다. 화면에 그릴 때 autoBox 가 현재 언어로 옮긴다.
  const checks = [
    { key: 'len', ok: n >= 130 && n <= 200, n, unit: 'count.char', warn: over ? 'over' : (n < 130 ? 'short' : '') },
    // 공식 문체 규정은 없다. 혼용과 해체 반말만 지적한다.
    { key: 'style', ok: !mixed && !cnt.casual, valKey: 'style.' + top,
      warn: cnt.casual ? 'banmal' : (mixed ? 'mixed' : '') },
    { key: 'title', ok: !titled, warn: titled ? 'titled' : '' },
    { key: 'flow', ok: sents.length >= 3 && (WS_CONN.test(body) || g / sents.length >= 25), n: sents.length, unit: 'count.sent', warn: sents.length < 3 ? 'choppy' : '' },
  ];

  return {
    frac: Math.max(0, Math.min(1, pts / 10)),
    pts: Math.round(pts * 10) / 10, max: 10, empty: false,
    hits, nHit, chars: n, sentences: sents.length, over,
    capped: pts < nHit * (10 / parts.length), checks,
  };
}

/* 문항 하나를 받아 알맞은 채점기를 고른다. 구술(oral)은 대상이 아니다. */
function wsScore(q, text) {
  if (!q || q.type !== 'writing') return null;
  return (q.exam === 'pre') ? wsScorePre(q, text) : wsScoreNat(q, text);
}
/* 이 문항에 채점 자료(accept 또는 parts)가 들어 있는지. 자료가 없으면 wsScore 가
   null 을 돌려주므로 아무 글이나 한 번 재어 보면 알 수 있다 —
   사전평가는 accept, 종합평가는 parts 라는 분기를 두 군데 적지 않는다. */
function wsCanScore(q) { return !!wsScore(q, 'x'); }

/* =====================================================================
   결과
   ===================================================================== */
function renderResult(list, answers, correct, opts) {
  lastResult = { list, answers, correct, opts };
  const { isMock, totalMc } = opts;
  showView('result');
  const denom = totalMc || list.length;
  const mcPct = denom ? Math.floor((correct / denom) * 100) : 0;
  // 체험으로 푼 시험이면 결과 맨 위에 안내를 얹는다(회원이면 그리지 않는다)
  renderTrialEnd(mcPct, correct, denom);
  const hasWriting = list.some((q) => q.type !== 'mc');
  // 배점은 트랙별로 다르다. 귀화·영주 65/10/25, 사전평가 72/3/25(필기 75 + 구술 25).
  const P = (exam() && exam().points) || { mc: 65, writing: 10, oral: 25 };
  const isComposite = isMock && hasWriting;
  const isLevelTrack = isMock && activeExam === 'pre';
  const numW = list.filter((q) => q.type === 'writing').length;
  const numO = list.filter((q) => q.type === 'oral').length;
  const mcScoreP = denom ? (correct / denom) * P.mc : 0;

  const passEl = $('scorePass');
  const levelBox = $('levelResult');
  const sb = $('scoreBreakdown');

  // 작문은 내용 기반으로 자동 채점하고 그 결과를 자가채점 칸에 미리 채운다.
  // 학습자가 버튼으로 다시 매기면 그쪽이 이긴다(수동 우선).
  const texts0 = (quiz && quiz.text) ? quiz.text : {};
  const autoW = {};
  if (isComposite) {
    list.forEach((q) => {
      if (q.type !== 'writing') return;
      const r = wsScore(q, texts0[q.id]);
      if (!r) return;                                  // 채점 데이터 없는 문항은 자가채점으로 남긴다
      autoW[q.id] = r;
      if (mockSelfGrade[q.id] == null) {
        mockSelfGrade[q.id] = r.frac;
        /* 처음 채점할 때만 기록한다. 언어를 바꾸면 refreshView 가 결과 화면을 다시
           그리는데 그때 또 세면 한 번 본 시험이 통계에 여러 번 쌓인다.
           gradeMock 이 회차마다 mockSelfGrade 를 비우므로 이 검사가 '처음' 을 가른다. */
        applyMockGrade(q, r.frac);
      }
    });
  }

  // A4: 미채점 작문·구술을 총점에 0점 합산하지 않는다.
  //  1층 = 객관식 X/만점(자동채점, 크게).  2층 = 자가채점 포함 추정 총점(전부 채점 시에만).
  /* 점수는 0.1점 자리까지 그대로 보여 준다. 반올림해서 보여 주면 한 화면 안에서
     숫자가 서로 안 맞는다 — 사전평가에서 객관식 45/48 은 67.5점인데 이것을 68 로 적으면
     밑줄의 '68 / 75' 가 90.67% 라서 큰 숫자 90 과 1점 어긋난다(245가지 조합 가운데
     73가지에서 이렇게 틀어진다). 분해표의 합계도 같은 이유로 세 줄의 합과 달랐다 —
     구술까지 매기고 나면 세 줄은 81인데 합계는 80 이라고 적혔다. 2026-11-10. */
  const dec1 = (x) => Math.round(x * 10) / 10;
  const mc65 = dec1(mcScoreP);
  function recompute() {
    let sw = 0, so = 0, gradedW = 0, gradedO = 0;
    list.forEach((q) => {
      const g = mockSelfGrade[q.id]; if (g == null) return;
      if (q.type === 'writing') { sw += g; gradedW++; } else if (q.type === 'oral') { so += g; gradedO++; }
    });
    const wScore = numW ? (sw / numW) * P.writing : 0;
    const oScore = numO ? (so / numO) * P.oral : 0;
    /* 합계는 화면에 찍히는 세 줄을 그대로 더한 값으로 낸다. 원래 값으로 더해 놓고
       줄마다 따로 반올림하면 세 줄의 합과 합계가 어긋난다. */
    const total = dec1(dec1(mcScoreP) + dec1(wScore) + dec1(oScore));
    const ungradedN = list.filter((q) => (q.type === 'writing' || q.type === 'oral') && mockSelfGrade[q.id] == null).length;
    const allGraded = ungradedN === 0;
    const wDone = gradedW >= numW;
    /* 작문을 몇 문항 맞혔는지 밑줄에 그대로 적는다. 2026-11-10 사용자 지적 —
       "객관식 3개, 작문 2개 틀렸는데 90점이면 작문은 안 센 것 아니냐."
       작문은 세고 있었다. 2개 다 틀려서 94 가 90 으로 내려간 것이 바로 그 4점이다.
       그런데 이 줄은 객관식 수만 적고 작문 자리에는 '자동채점 반영' 이라고만 했다 —
       작문을 몇 개 틀렸는지가 화면 어느 줄에도 없었다. 게다가 작문이 0점이면
       필기 합계와 객관식 점수가 같은 숫자로 찍혀(67.5/75 와 67.5/72) 더 그렇게 보인다.
       △ 는 반타작(0.5)을 뜻한다 — auto.notePre 가 쓰는 표시와 같다. */
    const wOk = list.filter((q) => q.type === 'writing' && mockSelfGrade[q.id] >= 1).length;
    const wHalf = list.filter((q) => q.type === 'writing' && mockSelfGrade[q.id] === 0.5).length;
    const wLine = (numW && wDone) ? ' · ' + t('result.wFrac', numW, wOk) + (wHalf ? ` (\u25b3${wHalf})` : '') : '';

    if (isLevelTrack) {
      // 사전평가는 합격·불합격이 아니라 단계 배정이다.
      // 구술까지 채점되면 100점 만점 총점으로, 아니면 필기(객관식+작문) 백분율로 단계를 추정한다.
      // 채점 안 된 작문을 0점으로 깔면 단계가 억울하게 내려간다. 채점 전이면 분모에서도 뺀다.
      const paper = mcScoreP + (wDone ? wScore : 0);
      const paperMax = P.mc + (wDone ? P.writing : 0);
      const est = allGraded ? total : Math.round((paper / paperMax) * 100);
      // 공식 규정: 구술이 3점 미만이면 필기 점수와 무관하게 0단계.
      // 구술을 끝까지 채점한 경우에만 이 규정을 적용할 수 있다.
      const oralFloor = gradedO >= numO && numO > 0 && oScore < 3;
      const lv = oralFloor ? PRE_LEVELS[PRE_LEVELS.length - 1] : preLevelFor(est);
      $('scorePct').textContent = est;
      $('scoreUnit').textContent = t('result.unit');
      $('scoreFrac').innerHTML = allGraded
        ? `<span class="score-line">${t('result.estTotal')}: <b>${t('result.estOf', total)}</b></span>` +
          `<span class="score-sub">${t('result.paperOf', dec1(paper), paperMax)}</span>`
        : `<span class="score-line">${t('result.paperScore')}: <b>${t('result.paperOf', dec1(paper), paperMax)}</b></span>` +
          `<span class="score-sub">${t('result.frac', denom, correct)}${wLine}</span>`;
      passEl.textContent = t('result.estLevel', tx(lv.name)) + (oralFloor ? ' · ' + t('result.oralFloor') : '');
      passEl.className = 'score-card__pass level';
      levelBox.innerHTML = renderLevelTable(lv);
      levelBox.classList.remove('hidden');
    } else {
      // 큰 숫자: 전부 채점되면 총점/100, 아니면 객관식 점수/만점
      $('scorePct').textContent = allGraded ? total : mc65;
      $('scoreUnit').textContent = allGraded ? t('result.estOf', '').replace(/\s*\{0\}\s*/, '') : '';
      $('scoreFrac').innerHTML = allGraded
        ? `<span class="score-line">${t('result.estTotal')}: <b>${t('result.estOf', total)}</b></span>` +
          `<span class="score-sub">${t('result.mcScore')} ${t('result.mcOf', mc65)}</span>`
        : `<span class="score-line">${t('result.mcScore')}: <b>${t('result.mcOf', mc65)}</b></span>` +
          `<span class="score-sub">${t('result.frac', denom, correct)}</span>`;
      // 합격선(60) 판정은 채점 완료 시에만 총점 기준. 아니면 중립 표기.
      if (allGraded) {
        const pass = total >= 60;
        passEl.textContent = pass ? t('result.pass') : t('result.fail');
        passEl.className = 'score-card__pass ' + (pass ? 'pass' : 'fail');
      } else {
        passEl.textContent = t('result.mcOnly', mc65);
        passEl.className = 'score-card__pass';
      }
      levelBox.classList.add('hidden');
    }

    const nAuto = Object.keys(autoW).length;
    /* 작문 가운데 하나라도 자동채점이 안 됐으면 "작문은 자동채점했습니다" 라고
       적으면 안 된다. 그 말을 믿고 자가채점 단추를 안 누르면 점수에서 빠진다. */
    const allAuto = numW > 0 && nAuto >= numW;
    /* 안내는 이 회차에 실제로 들어 있는 것만 말한다. 2026-11-07 사용자 요청으로 고쳤다 —
       "답을 제출하면 저절로 결과가 나오기를 바란다, 모범답안을 보고 내가 점수를 매기는
       것이 아니라". 작문은 v99 부터 자동으로 채점되는데 이 안내는 그 전 문구가 남아
       "작문·구술은 직접 점수를 매기세요" 라고 적고 있었다. 시험 전 유의사항도 같았다.
       직접 매기는 것은 구술뿐이다. */
    const notes = [];
    if (numW > 0) notes.push(allAuto ? t('sg.noteAuto') : t('sg.note'));
    if (numO > 0) notes.push(t('sg.oSelf'));
    sb.innerHTML =
      `<div class="bd-note">${notes.join(' ')}</div>` +
      `<div class="bd-row"><span>${t('bd.mc')}</span><span>${mc65} / ${P.mc}</span></div>` +
      `<div class="bd-row"><span>${t('bd.writing')}${allAuto ? ` <em class="bd-auto">${t('bd.autoTag')}</em>` : ''}</span>` +
        `<span>${wDone ? dec1(wScore) : '—'} / ${P.writing}</span></div>` +
      `<div class="bd-row"><span>${t('bd.oral')}</span><span>${gradedO < numO ? '—' : dec1(oScore)} / ${P.oral}</span></div>` +
      (allGraded
        ? `<div class="bd-row bd-total"><span>${t('bd.total')}</span><span>${total} / 100</span></div>`
        : `<div class="bd-prompt">${t('result.ungradedN', ungradedN)}</div>`);
  }

  if (isComposite) {
    sb.classList.remove('hidden');
    recompute();
  } else {
    sb.classList.add('hidden');
    levelBox.classList.add('hidden');
    $('scorePct').textContent = mcPct;
    $('scoreUnit').textContent = t('result.unit');
    $('scoreFrac').textContent = t('result.frac', denom, correct) + (hasWriting ? t('result.fracMore') : '');
    if (isMock && activeExam === 'pre') {
      // 작문·구술이 하나도 없는 사전평가 모의고사(풀이 빈 경우)라도 합격·불합격이 아니라 단계로 보여준다.
      const lv = preLevelFor(mcPct);
      passEl.textContent = t('result.estLevel', tx(lv.name));
      passEl.className = 'score-card__pass level';
      levelBox.innerHTML = renderLevelTable(lv);
      levelBox.classList.remove('hidden');
    } else if (isMock) { const pass = mcPct >= 60; passEl.textContent = pass ? t('result.pass') : t('result.fail'); passEl.className = 'score-card__pass ' + (pass ? 'pass' : 'fail'); }
    else { passEl.textContent = t('result.practice'); passEl.className = 'score-card__pass'; }
  }

  const cat = {};
  list.forEach((q, i) => { if (q.type !== 'mc') return; cat[q.category] = cat[q.category] || { c: 0, t: 0 }; cat[q.category].t++; if (answers[i] === q.answer) cat[q.category].c++; });
  const cb = $('catBreakdown'); cb.innerHTML = '';
  sortCats(Object.keys(cat)).forEach((c) => {
    const { c: cc, t: tt } = cat[c]; const p = Math.round((cc / tt) * 100);
    const row = document.createElement('div'); row.className = 'cat-row';
    row.innerHTML = `<span class="cat-row__name">${catName(c)}</span><span class="cat-row__bar"><span style="width:${p}%"></span></span><span class="cat-row__val">${cc}/${tt}</span>`;
    cb.appendChild(row);
  });

  const texts = (quiz && quiz.text) ? quiz.text : {};
  const rl = $('reviewList'); rl.innerHTML = '';
  list.forEach((q, i) => rl.appendChild(reviewItem(q, answers[i], texts[q.id], isComposite, mockSelfGrade[q.id], autoW[q.id])));
  /* 작문·구술의 도움말과 모범답안은 눌러야 열린다 — 연습 카드(renderWriting)·오답 카드와
     같은 꼴이다. 2026-11-02 에 "자동으로 채점은 하되 뒤에 힌트는 없었으면" 이라는 요청을
     받고 autoBox 에서 hint 를 뺐는데, 정작 그 바로 밑에서 이 화면이 guide 와 model 을
     통째로 펼쳐 놓고 있었다. 채점 결과와 답을 한눈에 같이 보여 주면 스스로 다시 생각해
     볼 틈이 없고, 나중에 오답 노트에서 그 문항을 다시 풀 때도 답을 이미 본 뒤가 된다.
     2026-11-10 에 다시 요청받아 고친다 — "자동 평가는 그대로, 제시어만 숨겨 달라". */
  rl.querySelectorAll('.review-item').forEach((el) => {
    const isOralItem = el.dataset.oral === '1';
    const tg = el.querySelector('.writing-card__guide-toggle');
    const gd = el.querySelector('.writing-card__guide');
    if (tg && gd) tg.addEventListener('click', () => {
      gd.classList.toggle('hidden');
      tg.textContent = gd.classList.contains('hidden') ? t('guide.show') : t('guide.hide');
    });
    const mtg = el.querySelector('.writing-card__model-toggle');
    const md = el.querySelector('.writing-card__model');
    if (mtg && md) mtg.addEventListener('click', () => {
      md.classList.toggle('hidden');
      const hid = md.classList.contains('hidden');
      mtg.textContent = isOralItem
        ? (hid ? t('oral.reveal') : t('oral.hideModel'))
        : (hid ? t('model.show') : t('model.hide'));
    });
  });
  if (isComposite) {
    rl.querySelectorAll('.sg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qid = btn.dataset.qid;
        const frac = parseFloat(btn.dataset.frac);
        mockSelfGrade[qid] = frac;
        /* 화면 점수만 고치고 끝내면 안 된다 — 여기서 매긴 것이 학습 통계와
           오답 노트에 그대로 들어가야 '틀린 것이 틀린 것으로' 남는다. */
        applyMockGrade(list.find((x) => x.id === qid), frac);
        btn.parentElement.querySelectorAll('.sg-btn').forEach((b) => b.classList.toggle('is-on', b === btn));
        recompute();
      });
    });
    rl.querySelectorAll('.sg-fix').forEach((btn) => {
      btn.addEventListener('click', () => {
        const body = btn.nextElementSibling;
        const nowHidden = body.classList.toggle('hidden');
        btn.setAttribute('aria-expanded', String(!nowHidden));
      });
    });
  }

  const wrongQs = list.filter((q, i) => q.type === 'mc' && answers[i] !== q.answer);
  $('retryWrongBtn').classList.toggle('hidden', wrongQs.length === 0);
  $('retryWrongBtn').onclick = () => startQuiz(shuffle(wrongQs), 'practice');
  // 같은 문제로 다시 풀기 — 문항은 그대로 두고 순서만 섞는다.
  // 자리를 외워서 맞히는 것을 막고, 보기 순서는 startQuiz 가 회차마다 다시 섞는다.
  $('retrySameBtn').onclick = () => startQuiz(shuffle(list), isMock ? 'mock' : 'practice');
}

function renderLevelTable(cur) {
  const rows = PRE_LEVELS.slice().reverse().map((l) => {
    const on = l.stage === cur.stage;
    return `<div class="level-row${on ? ' is-on' : ''}"><span class="level-row__stage">${tx(l.name)}${on ? ' ◀' : ''}</span><span class="level-row__range">${tx(l.range)}</span></div>`;
  }).join('');
  return `<div class="level-note">${t('result.levelDisclaimer')}</div><div class="level-table">${rows}</div>`;
}

/* 작문 자동채점 결과 상자 — 사전평가는 정오, 종합평가는 소주제 커버리지 + 점검 항목. */
function autoBox(q, r) {
  const esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  if (q.exam === 'pre') {
    const k = r.frac === 1 ? 'ok' : (r.frac === 0.5 ? 'mid' : 'no');
    const label = t(r.frac === 1 ? 'auto.ok' : (r.frac === 0.5 ? 'auto.mid' : (r.why === 'empty' ? 'auto.empty' : 'auto.no')));
    /* 2026-11-02. 틀리면 문항의 hint 를 점수 밑에 같이 내보내고 있었다. 뺀다.
       사용자 말: "자동으로 채점은 하되 뒤에 힌트는 없었으면".
       채점이 글을 쓰는 동안 저절로 돌게 되었으니, 틀린 그 자리에서 답을 가리키는 줄이
       따라 나오면 스스로 다시 생각해 볼 틈이 없다. 도움말은 카드의 '도움말 보기' 와
       '모범답안 보기' 에 그대로 있다 — 눌러야 열리므로 보고 말고를 스스로 고른다.
       (題庫의 hint 필드는 그대로 둔다. 지금은 화면 어디에도 쓰지 않는다.)
       2026-11-10. 이 주석은 2026-11-02 부터 2026-11-10 까지 **거짓이었다.** 이 상자를
       그리는 두 화면 가운데 결과 화면(reviewItem)은 바로 이 상자 밑에서 guide 와 model 을
       단추 없이 통째로 펼쳐 놓고 있었다. hint 만 빼고 끝낸 것이다. 이제 네 화면
       (renderWriting · wrongWriteCard · wrongSelfCard · reviewItem)이 모두 단추 뒤에 둔다.
       새 화면을 만들 때도 이 넷과 같은 꼴로 둘 것. */
    return `<div class="auto-box auto-box--${k}"><div class="auto-head"><span class="auto-verdict">${label}</span>` +
      `<span class="auto-pts">${r.frac * 1.5} / 1.5</span></div>` +
      `<div class="auto-note">${t('auto.notePre')}</div></div>`;
  }
  const parts = q.parts || [];
  const marks = parts.map((p, i) => `<span class="auto-part${r.hits[i] ? ' is-on' : ''}">${'①②③④'[i] || (i + 1)} ${esc(p.label)}</span>`).join('');
  const val = (c) => (c.valKey ? t(c.valKey) : (c.unit != null ? t(c.unit, c.n) : ''));
  const checks = (r.checks || []).map((c) => `<div class="auto-row${c.ok ? '' : ' is-warn'}"><span>${c.ok ? '✓' : '⚠'} ${t('auto.' + c.key)}` +
    `${c.warn ? ` <em>${t('auto.w.' + c.warn)}</em>` : ''}</span><span>${esc(val(c))}</span></div>`).join('');
  const cls = r.pts >= 7.5 ? 'ok' : (r.pts >= 5 ? 'mid' : 'no');
  const capped = r.capped ? `<div class="auto-hint">⚠ ${t('auto.capped')}</div>` : '';
  const over = r.over ? `<div class="auto-hint">⚠ ${t('auto.overNote')}</div>` : '';
  return `<div class="auto-box auto-box--${cls}"><div class="auto-head"><span class="auto-verdict">${t('auto.task')}</span>` +
    `<span class="auto-pts">${r.pts} / ${r.max}</span></div>` +
    `<div class="auto-parts">${marks}</div>${over}${capped}` +
    `<div class="auto-sub">${t('auto.checkHead')}</div><div class="auto-rows">${checks}</div>` +
    `<div class="auto-note">${t('auto.noteNat')}</div></div>`;
}

function reviewItem(q, chosen, writeText, sgMode, sgVal, auto) {
  const el = document.createElement('div');
  el.className = 'review-item';
  if (q.type !== 'mc') {
    const isOral = q.type === 'oral';
    const ans = (writeText || '').trim().replace(/</g, '&lt;');
    const empty = isOral ? t('review.emptyOral') : t('review.emptyWrite');
    let sgHtml = '';
    if (sgMode) {
      const lv = [['1', 'sg.good'], ['0.5', 'sg.mid'], ['0', 'sg.poor']];
      const btns = lv.map(([f, k]) => `<button type="button" class="sg-btn${String(sgVal) === f ? ' is-on' : ''}" data-qid="${q.id}" data-frac="${f}">${t(k)}</button>`).join('');
      /* 자동으로 채점된 문항에서는 고치는 단추를 접어 둔다. 늘 펼쳐 두면 자동 점수가
         이미 나와 있어도 '내가 점수를 매겨야 하는 것' 으로 읽힌다(2026-11-07 사용자 지적).
         손으로 이미 고친 문항은 펼친 채로 둔다 — 접어 버리면 자기가 매긴 점수가
         어디로 갔는지 알 수 없다. 자동 채점이 없는 구술은 그대로 펼쳐 둔다. */
      const changed = !!auto && sgVal != null && Number(sgVal) !== Number(auto.frac);
      sgHtml = auto
        ? `<div class="sg-grade sg-grade--fold">` +
            `<button type="button" class="sg-fix" aria-expanded="${changed}">${t('sg.fix')}</button>` +
            `<div class="sg-fix__body${changed ? '' : ' hidden'}">` +
              `<span class="sg-grade__label">${t('sg.headOverride')}</span><div class="sg-btns">${btns}</div>` +
            `</div></div>`
        : `<div class="sg-grade"><span class="sg-grade__label">${t('sg.head')}</span><div class="sg-btns">${btns}</div></div>`;
    }
    /* 채점 자료가 없어 자동채점이 안 된 작문은 그 사실을 그 자리에 적어 준다.
       아무 말도 없으면 '작문은 채점에서 빠지는구나' 로 읽힌다. */
    const autoHtml = auto ? autoBox(q, auto)
      : (sgMode && !isOral ? `<div class="sg-noauto">${t('sg.noAuto')}</div>` : '');
    el.innerHTML = `${qSpeakHtml(q)}
      <div class="review-item__q">${isOral ? oralQuestionHtml(q, false) : '✍️ ' + questionHtml(q, false)}</div>
      <div class="review-item__write ${ans ? '' : 'empty-ans'}">${ans || empty}</div>
      ${autoHtml}
      ${q.guide ? `<button type="button" class="writing-card__guide-toggle">${t('guide.show')}</button>
      <div class="writing-card__guide hidden">${bi(q.guide, gl(q, 'guide'))}</div>` : ''}
      ${q.model && !(q.type === 'oral' && q.otype === 'read') ? `<button type="button" class="writing-card__model-toggle">${isOral ? t('oral.hideModel') : t('model.show')}</button>
      <div class="writing-card__model${isOral ? '' : ' hidden'}">${bi(q.model, gl(q, 'model'))}</div>` : ''}
      ${sgHtml}`;
    wireQSpeak(el, q);
    if (isOral) el.dataset.oral = '1';
    return el;
  }
  let opts = '';
  q.choices.forEach((c, idx) => {
    let cls = ''; if (idx === q.answer) cls = 'correct'; else if (idx === chosen) cls = 'chosen-wrong';
    const czh = glc(q, idx);
    opts += `<div class="review-item__opt ${cls}">${NUM[idx]} ${bi(c, czh)}${idx === q.answer ? ' ✓' : ''}</div>`;
  });
  const unanswered = chosen === null || chosen === undefined;
  el.innerHTML = `<div class="review-item__q">${questionHtml(q, false)}</div>${opts}
    ${unanswered ? `<div class="review-item__opt chosen-wrong">${t('review.unanswered')}</div>` : ''}
    ${q.explanation ? `<div class="review-item__exp">💡 ${bi(q.explanation, gl(q, 'explanation'))}</div>` : ''}`;
  return el;
}

/* =====================================================================
   오답노트 — 숙련 원장 {id:{miss,streak,last}}
   - 옛 배열형 [id,...]은 로드 시 각 id를 {miss:1,streak:0,last:0}로 자동 승격.
   - 오답: miss+1, streak=0.  정답: streak+1 → 연속 2회면 제거.
   ===================================================================== */
/* 트랙별 오답 원장 로드(배열이면 맵으로 승격 후 저장) */
/* 되풀이 채점 버그(sw v55 이전)로 부풀려진 틀린 횟수를 한 번만 되돌린다.
   그 버그는 1초에 한 번씩 채점을 반복해 같은 문항의 miss 를 수백~수천까지 올렸다.
   진짜 횟수는 알 수 없으므로, 사람이 도달할 수 없는 값은 1회로 본다.
   졸업 판정은 streak 로 하므로 miss 를 되돌려도 학습 진행에는 영향이 없다. */
const MISS_REPAIRED = 'nq_missfix_v1';
function repairInflatedMiss() {
  try {
    if (localStorage.getItem(MISS_REPAIRED)) return;
    for (const suf of ['', '__perm', '__pre']) {
      const key = K.wrong + suf;
      const raw = ls(key, null);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
      let touched = false;
      for (const id of Object.keys(raw)) {
        const e = raw[id];
        if (e && typeof e === 'object' && (e.miss || 0) > 20) { e.miss = 1; touched = true; }
      }
      if (touched) save(key, raw);
    }
    localStorage.setItem(MISS_REPAIRED, '1');
  } catch {}
}

function loadWrong() {
  const raw = ls(ekey(K.wrong), {});
  if (Array.isArray(raw)) {
    const map = {};
    raw.forEach((id) => { if (id != null) map[id] = { miss: 1, streak: 0, last: 0 }; });
    save(ekey(K.wrong), map);
    return map;
  }
  return (raw && typeof raw === 'object') ? raw : {};
}
function wrongIds() { return Object.keys(loadWrong()); }
/* 홈 뱃지의 숫자는 오답 노트에 실제로 그려지는 카드 수와 같아야 한다.
   원장에는 지금 트랙에 더는 없는 문항도 남는다 — 2026-11-09 에 역사 6문항을
   사전평가에서 종합평가로 옮겼는데, 그 전에 틀려서 `nq_wrong__pre` 에 들어가 있던
   것은 renderWrong 이 inExam 으로 걸러 내므로 카드가 없다. 그대로 세면 뱃지에만
   영영 남아 '다 지워도 안 줄어드는 숫자' 가 된다.
   원장 자체는 건드리지 않는다 — 문항이 되돌아오면 카드도 되돌아와야 한다.
   題庫가 아직 다 안 실렸으면 거를 수가 없으니 원장 수를 그대로 쓴다(catalogMcCount 와 같은 꼴). */
function wrongCount() { return (bankFullyLoaded && BANK.length) ? wrongSolvable().length : wrongIds().length; }
function addWrong(id) {
  const w = loadWrong();
  const cur = w[id] || { miss: 0, streak: 0, last: 0 };
  cur.miss = (cur.miss || 0) + 1; cur.streak = 0; cur.last = Date.now();
  w[id] = cur; save(ekey(K.wrong), w);
}
function removeWrong(id) {
  // 정답 1회: streak 증가, 연속 2회면 졸업(제거).
  const w = loadWrong();
  const cur = w[id];
  if (!cur) return;
  cur.streak = (cur.streak || 0) + 1; cur.last = Date.now();
  if (cur.streak >= 2) delete w[id]; else w[id] = cur;
  save(ekey(K.wrong), w);
}
/* F: 문항별 삭제 — 숙련도와 무관하게 원장에서 즉시 제거 */
function deleteWrong(id) {
  const w = loadWrong();
  if (!(id in w)) return;
  delete w[id];
  save(ekey(K.wrong), w);
}

/* ---------------------------------------------------------------------
   F: 오답노트 카드 — 답을 가리고 실제 문제처럼 다시 푼다.
   - 보기는 카드마다 섞어서 보여주고(판정은 원본 인덱스), 고르는 즉시 채점.
   - 채점 결과는 학습 통계·오답 원장(miss/streak)에 그대로 반영.
   - 틀리면 '다시 풀기'로 그 자리에서 재도전, 맞히면 졸업 여부를 카드에 표시.
   --------------------------------------------------------------------- */
function wrongMetaHtml(meta) {
  const miss = (meta && meta.miss) || 0;
  const almost = ((meta && meta.streak) || 0) >= 1;
  return `<span class="wrong-badge">${t('wrong.miss', miss)}</span>` +
    (almost ? `<span class="wrong-almost">${t('wrong.almost')}</span>` : '');
}
function wrongCard(q) {
  const el = document.createElement('div');
  el.className = 'review-item wrong-card';
  el.innerHTML = `<div class="wrong-meta"><span class="wrong-meta__badges"></span>
      <button type="button" class="wrong-del" title="${t('wrong.del')}" aria-label="${t('wrong.del')}">✕</button></div>
    <div class="review-item__q">${questionHtml(q, false)}</div>
    <div class="choices wrong-card__choices"></div>
    <div class="feedback hidden"></div>
    <div class="wrong-card__actions hidden"><button type="button" class="btn btn--ghost wrong-retry">${t('wrong.retry')}</button></div>`;

  const badges = el.querySelector('.wrong-meta__badges');
  const cwrap = el.querySelector('.wrong-card__choices');
  const fb = el.querySelector('.feedback');
  const actions = el.querySelector('.wrong-card__actions');
  const syncBadges = () => { badges.innerHTML = wrongMetaHtml(loadWrong()[q.id]); };

  function ask() {
    el.classList.remove('is-graduated');
    fb.classList.add('hidden');
    actions.classList.add('hidden');
    cwrap.innerHTML = '';
    syncBadges();
    const order = shuffle(q.choices.map((_, k) => k));   // 표시위치 → 원본인덱스
    order.forEach((origIdx, pos) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'choice';
      b.innerHTML = `<span class="choice__num">${NUM[pos]}</span><span>${bi(q.choices[origIdx], glc(q, origIdx))}</span>`;
      b.addEventListener('click', () => grade(order, origIdx));
      cwrap.appendChild(b);
    });
  }

  function grade(order, chosen) {
    const ok = chosen === q.answer;
    recordAnswer(q, ok);
    if (ok) removeWrong(q.id); else addWrong(q.id);
    const graduated = ok && !(q.id in loadWrong());
    cwrap.querySelectorAll('.choice').forEach((b, pos) => {
      b.disabled = true;
      const orig = order[pos];
      if (orig === q.answer) b.classList.add('is-correct');
      else if (orig === chosen) b.classList.add('is-wrong');
    });
    const ansPos = order.indexOf(q.answer);
    const head = ok ? t('fb.correct') : t('fb.wrong', NUM[ansPos] + ' ' + q.choices[q.answer]);
    fb.className = 'feedback' + (ok ? '' : ' is-wrong');
    fb.innerHTML = `<strong>${head}</strong>${bi(renumber(q.explanation || '', order), renumber(gl(q, 'explanation'), order))}` +
      (graduated ? `<div class="wrong-card__grad">${t('wrong.grad')}</div>` : '');
    fb.classList.remove('hidden');
    if (graduated) { el.classList.add('is-graduated'); badges.innerHTML = ''; }
    else { syncBadges(); actions.classList.toggle('hidden', ok); }
    renderHome();
    $('startWrongBtn').classList.toggle('hidden', wrongQuizList().length === 0);
  }

  el.querySelector('.wrong-retry').addEventListener('click', ask);
  el.querySelector('.wrong-del').addEventListener('click', () => {
    if (!confirm(t('wrong.confirmDel'))) return;
    deleteWrong(q.id);
    el.remove();
    toast(t('wrong.deleted'));
    renderHome();
    if (!$('wrongList').children.length) renderWrong(); else $('startWrongBtn').classList.toggle('hidden', wrongQuizList().length === 0);
  });

  ask();
  return el;
}
/* 작문 오답 카드 — 객관식 오답 카드(wrongCard)와 같은 일을 한다.
   고를 보기가 없으므로 칸에 다시 써 보고, 칸을 벗어나면 채점한다.
   맞히면 연속 두 번으로 졸업하고(removeWrong) 틀리면 횟수가 오른다(addWrong). */
/* 채점 자료가 없어 스스로 매겨야 하는 오답 카드 — 자동채점이 안 되는 작문과 구술.
   2026-11-07. 자가채점을 오답 노트에 넣기 시작하자(applyMockGrade) 이 꼴의 문항이
   처음으로 원장에 들어오게 됐는데, 그때까지 이런 문항은 reviewItem 으로 그냥 읽어 보는
   카드였다 — 다시 답할 칸도, 지울 ✕ 도 없었다. 한 번 들어가면 '오답 노트 비우기' 로
   통째로 지우는 것 말고는 꺼낼 길이 없었다. 다른 카드와 같은 규칙을 준다:
   한 번 매기면 잠그고, 틀렸으면 '다시 풀기', 두 번 연속 '잘 씀' 이면 졸업한다. */
function wrongSelfCard(q) {
  const isOral = q.type === 'oral';
  const el = document.createElement('div');
  el.className = 'review-item wrong-card';
  const lv = [['1', 'sg.good'], ['0.5', 'sg.mid'], ['0', 'sg.poor']];
  el.innerHTML = `<div class="wrong-meta"><span class="wrong-meta__badges"></span>
      <button type="button" class="wrong-del" title="${t('wrong.del')}" aria-label="${t('wrong.del')}">✕</button></div>
    ${qSpeakHtml(q)}
    <div class="review-item__q">${isOral ? oralQuestionHtml(q, false) : '✍️ ' + questionHtml(q, false)}</div>
    ${isOral ? '' : `<textarea class="wrong-card__write" placeholder="${writingPlaceholder(q, 'writing.draftPh')}"></textarea>`}
    ${isOral
      /* 구술 카드에는 '채점 자료가 없으니 적고 나서 스스로 매기라' 는 안내를 띄우지 않는다.
         구술은 원래 적는 칸이 없고 자동 채점이 있어 본 적도 없다 — 그 문구는 자료가
         빠진 작문을 가리키는 말이다. 2026-12-02 에 구술이 오답 노트에 들어오기 시작하면서
         눈에 띄었다. reviewItem 은 이미 `sgMode && !isOral` 로 같게 걸러 두고 있었다.
         대신 연습 카드와 같은 '가리고 말하기' 안내를 둔다. */
      ? ''
      : `<div class="sg-noauto">${t('sg.noAuto')}</div>`}
    <div class="sg-grade"><span class="sg-grade__label">${t('sg.head')}</span><div class="sg-btns">` +
      lv.map(([f, k]) => `<button type="button" class="sg-btn" data-frac="${f}">${t(k)}</button>`).join('') +
    `</div></div>
    <div class="wrong-card__actions hidden"><button type="button" class="btn btn--ghost wrong-retry">${t('wrong.retry')}</button></div>
    ${q.guide ? `<button type="button" class="writing-card__guide-toggle">${t('guide.show')}</button>
    <div class="writing-card__guide hidden">${bi(q.guide, gl(q, 'guide'))}</div>` : ''}
    ${q.model && !(q.type === 'oral' && q.otype === 'read') ? `<button type="button" class="writing-card__model-toggle">${isOral ? t('oral.hideModel') : t('model.show')}</button>
    <div class="writing-card__model${isOral ? '' : ' hidden'}">${bi(q.model, gl(q, 'model'))}</div>` : ''}`;

  wireQSpeak(el, q);
  const badges = el.querySelector('.wrong-meta__badges');
  const box = el.querySelector('textarea');
  const actions = el.querySelector('.wrong-card__actions');
  const btns = [...el.querySelectorAll('.sg-btn')];
  const syncBadges = () => { badges.innerHTML = wrongMetaHtml(loadWrong()[q.id]); };
  syncBadges();

  /* 여기 쓴 글은 임시 저장에 넣지 않는다 — 작문 연습에 써 둔 글을 덮으면 안 된다.
     wrongWriteCard 와 같은 까닭이다. */
  let armed = true;   // 한 번 보여 준 문제에 한 번만 매긴다
  const lock = (on) => { btns.forEach((b) => { b.disabled = on; }); if (box) box.readOnly = on; };
  btns.forEach((b) => b.addEventListener('click', () => {
    if (!armed) return;
    armed = false;
    const frac = parseFloat(b.dataset.frac);
    btns.forEach((x) => x.classList.toggle('is-on', x === b));
    lock(true);
    recordWriting(q, frac);
    actions.classList.toggle('hidden', frac >= 1);
    if (!(q.id in loadWrong())) {
      el.classList.add('is-graduated');
      badges.innerHTML = '';
      el.querySelector('.sg-grade').insertAdjacentHTML('afterend', `<div class="wrong-card__grad">${t('wrong.grad')}</div>`);
    } else { syncBadges(); }
    renderHome();
    $('startWrongBtn').classList.toggle('hidden', wrongQuizList().length === 0);
  }));
  el.querySelector('.wrong-retry').addEventListener('click', () => {
    armed = true; lock(false);
    btns.forEach((x) => x.classList.remove('is-on'));
    actions.classList.add('hidden');
    el.classList.remove('is-graduated');
    const g = el.querySelector('.wrong-card__grad'); if (g) g.remove();
    if (box) { box.value = ''; box.focus(); }
    syncBadges();
  });
  const tg = el.querySelector('.writing-card__guide-toggle');
  if (tg) { const gd = el.querySelector('.writing-card__guide');
    tg.addEventListener('click', () => { gd.classList.toggle('hidden'); tg.textContent = gd.classList.contains('hidden') ? t('guide.show') : t('guide.hide'); }); }
  const mtg = el.querySelector('.writing-card__model-toggle');
  if (mtg) { const md = el.querySelector('.writing-card__model');
    mtg.addEventListener('click', () => { md.classList.toggle('hidden'); mtg.textContent = md.classList.contains('hidden') ? t(isOral ? 'oral.reveal' : 'model.show') : t(isOral ? 'oral.hideModel' : 'model.hide'); }); }
  el.querySelector('.wrong-del').addEventListener('click', () => {
    if (!confirm(t('wrong.confirmDel'))) return;
    stopSpeak();   // 이 카드만 지우고 목록은 다시 그리지 않으므로 여기서 끊는다
    deleteWrong(q.id);
    el.remove();
    toast(t('wrong.deleted'));
    renderHome();
    $('startWrongBtn').classList.toggle('hidden', wrongQuizList().length === 0);
    if (!$('wrongList').children.length) renderWrong();
  });
  return el;
}

function wrongWriteCard(q) {
  const el = document.createElement('div');
  el.className = 'review-item wrong-card';
  /* 칸은 비워 둔 채로 연다. 객관식 오답 카드가 고른 답을 가리고 다시 묻는 것과 같다.
     지난번에 쓴 글을 되살려 놓으면 두 가지가 어긋난다 — 답을 보고 베끼게 되고,
     글이 그대로라 '다시 맞혔다' 로 세지 않아 두 번 연속 맞혀도 졸업하지 못한다. */
  el.innerHTML = `<div class="wrong-meta"><span class="wrong-meta__badges"></span>
      <button type="button" class="wrong-del" title="${t('wrong.del')}" aria-label="${t('wrong.del')}">✕</button></div>
    <div class="review-item__q">✍️ ${questionHtml(q, false)}</div>
    <textarea class="wrong-card__write" placeholder="${writingPlaceholder(q, 'writing.draftPh')}"></textarea>
    <div class="writing-card__auto"></div>
    <div class="wrong-card__actions hidden"><button type="button" class="btn btn--ghost wrong-retry">${t('wrong.retry')}</button></div>
    ${q.guide ? `<button type="button" class="writing-card__guide-toggle">${t('guide.show')}</button>
    <div class="writing-card__guide hidden">${bi(q.guide, gl(q, 'guide'))}</div>` : ''}
    ${q.model && !(q.type === 'oral' && q.otype === 'read') ? `<button type="button" class="writing-card__model-toggle">${t('model.show')}</button>
    <div class="writing-card__model hidden">${bi(q.model, gl(q, 'model'))}</div>` : ''}`;

  const badges = el.querySelector('.wrong-meta__badges');
  const box = el.querySelector('textarea');
  const syncBadges = () => { badges.innerHTML = wrongMetaHtml(loadWrong()[q.id]); };
  syncBadges();

  /* 여기에 쓴 글은 임시 저장에 넣지 않는다. 이 칸은 '다시 풀어 보는 자리' 이지
     글을 다듬는 자리가 아니다. 저장하면 작문 연습에 써 둔 긴 글이, 오답 노트에서
     두 글자 치다 만 것으로 덮여 사라진다(되돌릴 방법이 없다). */
  /* 도움말·모범답안·삭제를 눌러도 칸에서 초점이 빠지지 않게 한다. 초점이 빠지면 blur 가
     먼저 일어나 쓰다 만 글이 채점되고 틀린 횟수가 올라간다 — 삭제는 확인 창을 취소해도
     그 횟수가 남는다. 브라우저마다 단추에 초점을 주기도 하고 안 주기도 해서 둘 다 막는다. */
  el.querySelectorAll('.writing-card__guide-toggle, .writing-card__model-toggle, .wrong-del')
    .forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
  const tg = el.querySelector('.writing-card__guide-toggle'); const gd = el.querySelector('.writing-card__guide');
  if (tg && gd) tg.addEventListener('click', () => { gd.classList.toggle('hidden'); tg.textContent = gd.classList.contains('hidden') ? t('guide.show') : t('guide.hide'); });
  const mtg = el.querySelector('.writing-card__model-toggle');
  if (mtg) {
    const md = el.querySelector('.writing-card__model');
    mtg.addEventListener('click', () => { md.classList.toggle('hidden'); mtg.textContent = md.classList.contains('hidden') ? t('model.show') : t('model.hide'); });
  }

  const actions = el.querySelector('.wrong-card__actions');
  const api = wireWriteGrading(el, q, {
    single: true,
    onGraded: (r) => {
      /* 채점했으면 칸을 잠근다. 잠그지 않으면 맞힌 답에 글자 하나만 더해도 '또 맞혔다'
         가 되어, 한 번 쓴 답으로 졸업해 버린다. */
      box.readOnly = true;
      /* 맞혔으면 다시 풀 것이 없다. 한 번 더 맞혀야 졸업이지만 그 한 번은 다음에 들어올
         때 받는다 — 객관식 오답 카드와 같다. 틀렸으면 그 자리에서 다시 쓰게 한다. */
      actions.classList.toggle('hidden', r.frac >= 1);
      const graduated = !(q.id in loadWrong());
      if (graduated) {
        el.classList.add('is-graduated');
        badges.innerHTML = '';
        el.querySelector('.writing-card__auto').insertAdjacentHTML('beforeend',
          `<div class="wrong-card__grad">${t('wrong.grad')}</div>`);
      } else {
        el.classList.remove('is-graduated');
        syncBadges();
      }
      renderHome();
      $('startWrongBtn').classList.toggle('hidden', wrongQuizList().length === 0);
    },
  });
  el.querySelector('.wrong-retry').addEventListener('click', () => {
    box.readOnly = false;
    actions.classList.add('hidden');
    el.classList.remove('is-graduated');
    if (api) api.rearm();
    syncBadges();
    box.focus();
  });

  el.querySelector('.wrong-del').addEventListener('click', () => {
    if (!confirm(t('wrong.confirmDel'))) return;
    deleteWrong(q.id);
    el.remove();
    toast(t('wrong.deleted'));
    renderHome();
    if (!$('wrongList').children.length) renderWrong(); else $('startWrongBtn').classList.toggle('hidden', wrongQuizList().length === 0);
  });
  return el;
}

/* '오답 다시 풀기' 는 보기를 골라 넘기는 흐름이라 객관식만 넣는다.
   작문 오답은 목록 안의 카드에서 그 자리에 다시 써 보고 채점한다(wrongWriteCard). */
function wrongQuizList() { return wrongSolvable().filter((q) => q.type === 'mc'); }

/* 현재 트랙에서 다시 풀 수 있는 오답 문항(문항은행에 살아 있고 같은 시험 풀인 것만) */
function wrongSolvable() {
  const w = loadWrong();
  return Object.keys(w).map((id) => BANK.find((q) => q.id === id)).filter((q) => q && inExam(q));
}
function renderWrong() {
  stopSpeak();   // renderWriting 과 같은 까닭 — 카드가 사라져도 소리는 계속 난다
  const list = wrongSolvable();
  $('startWrongBtn').classList.toggle('hidden', wrongQuizList().length === 0);
  const rl = $('wrongList'); rl.innerHTML = '';
  if (!list.length) { rl.innerHTML = `<div class="empty">${t('wrong.empty')}</div>`; return; }
  /* 객관식은 보기를 다시 고르는 카드, 채점 자료가 있는 작문은 다시 써 보는 카드,
     그 밖(구술·채점 자료 없는 작문·옛 데이터)은 스스로 매기는 카드.
     셋 다 ✕ 와 졸업이 있어야 한다 — 들어올 길만 있고 나갈 길이 없으면 안 된다. */
  list.forEach((q) => rl.appendChild(
    q.type === 'mc' ? wrongCard(q)
      : (q.type === 'writing' && wsCanScore(q)) ? wrongWriteCard(q)
        : wrongSelfCard(q)));
}

/* =====================================================================
   G: 듣고 말하기 — 브라우저 음성합성으로 대본을 읽어 준다.
   실제 시험은 음성을 듣고 답하므로, 대본은 기본으로 가려 두고 답한 뒤 확인하게 한다.
   ===================================================================== */
const TTS = window.speechSynthesis || null;

/* 애플 기기에는 Eddy·Flo·Grandma·Rocko 같은 '캐릭터 음성'이 언어마다 깔려 있다.
   일부러 만화처럼 들리게 만든 것이라 학습용으로는 못 쓴다.
   getVoices() 로 그냥 첫 번째 한국어 음성을 고르면 이것들이 걸려서
   외계인처럼 들린다. 정식 음성(애플 Yuna, 윈도우 Heami, 안드로이드 Google)을 먼저 찾는다. */
const TTS_NOVELTY = /^(eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley|bells|boing|bubbles|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|albert|bad news|good news|bahh|deranged|hysterical|junior|kathy|princess|ralph)\b/i;
/* 음성 품질에 점수를 매겨 가장 좋은 것을 고른다.
   기기에 기본으로 깔린 것은 '압축(compact)' 판이라 기계음이 난다.
   사용자가 시스템 설정에서 고품질 판을 내려받으면 이름에 Enhanced/Premium 이 붙는데,
   그때 자동으로 그쪽을 쓰도록 순위를 매긴다. */
/* 음질 표시는 기기 언어로 번역되어 나온다. 2026-12-02 에 직접 보고 알았다 —
   중국어로 맞춰 둔 맥에서 한국어 음성이 'Jian（高音质）' · 'Minsu（优化音质）' · 'Yuna' 로
   나오는데, 영어 낱말만 찾고 있어서 셋 다 0점이 되고, 결국 '기본 한국어 음성' 규칙에
   걸린 Yuna(압축판)가 뽑혔다. 더 좋은 음성을 옆에 두고 가장 기계적인 것을 고르고
   있었던 셈이다. 애플 표기로 Premium=高音质/프리미엄, Enhanced=优化音质/향상된 이다. */
const TTS_PREMIUM = /premium|siri|프리미엄|高音质|高品質|プレミアム|cao cấp|พรีเมียม/i;
const TTS_ENHANCED = /enhanced|natural|neural|향상|고급|优化音质|增强|高品质|拡張|nâng cao|ปรับปรุง/i;
function ttsScore(v) {
  const n = v.name;
  let s = 0;
  if (TTS_PREMIUM.test(n)) s += 100;               // 가장 자연스러움
  else if (TTS_ENHANCED.test(n)) s += 80;
  if (/google|microsoft/i.test(n)) s += 40;        // 안드로이드·윈도우의 정식 음성
  if (/yuna|heami|sunhi/i.test(n)) s += 20;        // 각 플랫폼의 기본 한국어 음성
  if (v.localService) s += 5;                      // 오프라인에서도 되는 쪽을 살짝 우대
  return s;
}

/* 읽는 속도 — 2026-12-02 사용자 지적: "声音很奇怪啊 … 像机器人 一个字一个字的读"(아이폰).
   그때까지 0.92 로 못박혀 있었다. 아이폰에 처음부터 깔려 있는 한국어 음성(Yuna 압축판)은
   음절 조각을 이어 붙이는 방식이라, 1.0 보다 느리게 틀면 조각 사이가 늘어나 '한 글자씩
   읽는' 것처럼 들린다. 그래서 기본값을 음성 자체의 속도인 1.0 으로 돌리고, 느리게 듣고
   싶은 사람은 고를 수 있게 했다. 0.92 라는 값은 어디에도 근거가 없었다.
   ※ 아이폰에서 소리가 기계처럼 들리는 더 큰 까닭은 따로 있고 그건 못 고친다 — tts.iosNote 문구. */
const TTS_RATES = { '0.5': 0.5, '1': 1, '1.1': 1.1, '1.2': 1.2, '1.3': 1.3, '1.5': 1.5, '1.75': 1.75 };
const TTS_SPEEDS = ['0.5', '1', '1.1', '1.2', '1.3', '1.5', '1.75'];
const TTS_SAMPLE = '안녕하세요. 한국어 듣기 연습을 시작하겠습니다.';
function ttsPref() {
  const p = ls(K.tts, {}) || {};
  const speed = ({ slow: '0.5', mid: '1', fast: '1.5', '2': '1.75', '3': '1.75' })[p.speed] || String(p.speed);
  return { speed: TTS_SPEEDS.includes(speed) ? speed : '1', voice: p.voice || '' };
}
function ttsRate() { return TTS_RATES[ttsPref().speed]; }
/* usableOnly=true 면 캐릭터 음성(Eddy·Flo·Grandma…)을 뺀다. 자동 선택에서만 걸러 두고
   고르는 목록에는 다 내보냈더니, 열한 개 가운데 일곱이 만화 음성이었다. 눌러 볼수록
   소리가 더 이상해지는 목록은 없느니만 못하다. 하나도 안 남으면 어쩔 수 없이 전부 쓴다. */
function koVoices(usableOnly) {
  const all = TTS ? TTS.getVoices().filter((v) => /^ko/i.test(v.lang)) : [];
  if (!usableOnly || !all.length) return all;
  const plain = all.filter((v) => !TTS_NOVELTY.test(v.name.replace(/\s*\(.*\)$/, '')));
  return plain.length ? plain : all;
}
/* 아이폰이냐 아니냐를 가리려다 그만두었다. 아이패드는 navigator.platform 이 'MacIntel' 로
   나와서 터치 점수로 가려야 하는데, 그러면 터치되는 맥과 개발자도구의 기기 모의에서
   참이 된다(실제로 그렇게 잘못 떴다). 틀린 판정으로 맞는 안내를 감추느니, 기기를 가리지
   말고 늘 적어 둔다. 어느 기기에서나 맞는 말이기도 하다. */

let ttsVoice = null;
function pickKoVoice() {
  const pool = koVoices(true);
  if (!pool.length) return null;
  /* 사용자가 고른 음성이 있으면 그것을 쓴다. 기기에서 사라졌으면 아래 자동 선택으로 내려간다. */
  const want = ttsPref().voice;
  if (want) { const hit = pool.find((v) => v.name === want); if (hit) return hit; }
  return pool.slice().sort((a, b) => ttsScore(b) - ttsScore(a))[0];
}
/* 음성 목록은 비동기로 채워진다. 페이지가 막 열렸을 때 getVoices() 는 빈 배열일 수 있어
   그 상태로 고르면 음성이 안 잡히고 기기 기본 음성(중국어일 수도 있다)으로 한국어를 읽는다. */
if (TTS) {
  ttsVoice = pickKoVoice();
  /* 목록이 늦게 오면 '쓸 수 있는 한국어 음성 N개' 와 고르는 칸이 옛 값에 멈춰 있었다.
     실제로 읽는 음성은 바로 위에서 다시 고르니 소리는 맞는데 화면의 숫자만 틀린 꼴이라,
     사용자가 그 숫자를 믿고 '음성이 안 깔렸나 보다' 하며 설정에서 엉뚱한 데를 뒤지게 된다.
     2026-12-03. 열려 있으면 다시 그린다 — 고른 음성과 속도는 K.tts 에 있어 보존된다. */
  TTS.addEventListener('voiceschanged', () => {
    ttsVoice = pickKoVoice();
    const el = document.getElementById('ttsSetup');
    if (!el || el.classList.contains('hidden') || !el.innerHTML) return;
    const body = el.querySelector('.tts-setup__body');
    const wasOpen = !!(body && !body.classList.contains('hidden'));
    el.innerHTML = ttsSetupHtml();
    wireTtsSetup(el);
    if (wasOpen) {
      const nb = el.querySelector('.tts-setup__body');
      const tg = el.querySelector('.tts-setup__toggle');
      if (nb) nb.classList.remove('hidden');
      if (tg) tg.textContent = t('tts.close');
    }
  });
}

/* 소리로 읽을 때는 화면용 표시를 걷어낸다.
   <br> 를 그대로 넘기면 '비 아르' 처럼 읽히고, 대화 표시 '가:' 는 '가 콜론' 이 된다.
   화면에는 그대로 보여 주고 읽을 때만 다듬는다. */
function speakable(text) {
  return String(text == null ? '' : text)
    .replace(/<br\s*\/?>/gi, ' ')       // 줄바꿈 태그는 잠깐 쉬는 자리로
    .replace(/<[^>]*>/g, '')            // 나머지 태그 제거
    .replace(/(^|\s)([가나다라])\s*:\s*/g, '$1')   // 대화 화자 표시 '가:' 제거
    .replace(/[\s　]+/g, ' ')
    .trim();
}

function speak(text, onEnd) {
  if (!TTS) { onEnd && onEnd(); return false; }
  const say = speakable(text);
  if (!say) { onEnd && onEnd(); return false; }
  /* 재생 중이 아니면 cancel() 을 부르지 않는다. 웹킷에는 cancel 콜백이 비동기로 와서
     바로 뒤에 넣은 utterance 까지 지워 버리는 버그가 오래 있었다(WebKit 191745, 사파리 12
     때부터 보고). 아이폰은 브라우저가 전부 웹킷이라 피해 갈 길이 없으니, 부를 일이
     없으면 아예 안 부른다. 다른 카드를 누른 때는 speaking 이 참이라 그대로 끊긴다. */
  if (TTS.speaking || TTS.pending) TTS.cancel();
  if (!ttsVoice) ttsVoice = pickKoVoice();   // 첫 재생 때 아직 안 잡혔으면 다시 시도
  const u = new SpeechSynthesisUtterance(say);
  u.lang = 'ko-KR';
  u.rate = ttsRate();
  if (ttsVoice) u.voice = ttsVoice;
  /* 끝났다는 신호를 한 번만 흘린다. 아래 지킴이와 onend 가 겹쳐 두 번 불리면
     단추 글자가 '다시 듣기' 로 갔다가 또 돌아온다. */
  let done = false, started = false;
  const finish = () => { if (done) return; done = true; onEnd && onEnd(); };
  u.onend = u.onerror = finish;
  u.onstart = () => { started = true; };
  /* 기기에 한국어 음성이 하나도 없으면 왜 조용한지 알려 준다.
     '목록이 아직 안 채워진 것'과는 구별된다 — 그때는 getVoices() 자체가 빈 배열이다.
     목록은 찼는데 그 안에 한국어가 없으면, 이 기기는 한국어를 읽지 못한다. */
  if (!ttsVoice && TTS.getVoices().length) toast(t('tts.none'), 3200);
  TTS.speak(u);
  /* 소리가 아예 안 나는 기기가 있다 — 한국어 음성이 없으면 voice 가 null 이라 엔진이
     조용히 버리고 onend 도 오지 않아, 단추가 '■ 멈춤' 에 걸린 채로 남는다
     (2026-12-02 한국어 음성 없는 기기를 흉내 내어 확인).
     판단은 speaking 을 들여다보는 대신 onstart 로 한다 — 엔진이 말하기 시작했으면
     반드시 onstart 가 오고, 그러면 이 지킴이는 아무 일도 하지 않는다. speaking 은
     재생 시작이 늦는 기기에서 아직 거짓일 수 있어, 그것만 보고 끊으면 말하는 도중에
     단추 글자가 되돌아간다. 둘 다 아닐 때만 끝난 것으로 친다. */
  setTimeout(() => { if (!started && !TTS.speaking && !TTS.pending) finish(); }, 1500);
  return true;
}
function stopSpeak() { if (TTS) TTS.cancel(); }
/* 소리 설정 — 구술 연습 화면 맨 위의 접이식 한 줄.
   속도와 음성은 이 앱 전체(시험 화면·오답 노트·결과 복습)에 함께 적용된다.
   아이폰에서는 왜 소리가 기계 같은지도 여기서 솔직히 적어 둔다. 고칠 수 없는 것을
   고칠 수 있는 것처럼 두면 사용자가 설정만 계속 뒤지게 된다. */
function ttsSetupHtml() {
  const pref = ttsPref();
  const vs = koVoices(true);
  return `<div class="tts-setup__row">
        <label class="tts-speed-control">
          <span class="tts-setup__label">${t('tts.speed')}</span>
          <select class="tts-speed-select">${TTS_SPEEDS.map((k) =>
            `<option value="${k}"${pref.speed === k ? ' selected' : ''}>${k === '1' ? '1.0' : k}×</option>`).join('')}</select>
        </label>
      </div>
    <button type="button" class="tts-setup__toggle">${t('tts.open')}</button>
    <div class="tts-setup__body hidden">
      ${vs.length > 1 ? `<div class="tts-setup__row">
        <span class="tts-setup__label">${t('tts.voice')}</span>
        <select class="tts-voice">${vs.map((v) =>
          `<option value="${escHtml(v.name)}"${pref.voice === v.name ? ' selected' : ''}>${escHtml(v.name)}</option>`).join('')}</select>
      </div>` : ''}
      <div class="tts-setup__row">
        <button type="button" class="tts-test">${t('tts.test')}</button>
        <span class="tts-setup__note">${vs.length ? t('tts.found', vs.length) : t('tts.none')}</span>
      </div>
      <div class="tts-setup__ios">${t('tts.iosNote')}</div>
    </div>`;
}
function wireTtsSetup(el) {
  const tg = el.querySelector('.tts-setup__toggle');
  const body = el.querySelector('.tts-setup__body');
  if (tg && body) tg.addEventListener('click', () => {
    body.classList.toggle('hidden');
    tg.textContent = body.classList.contains('hidden') ? t('tts.open') : t('tts.close');
  });
  const speedSelect = el.querySelector('.tts-speed-select');
  if (speedSelect) speedSelect.addEventListener('change', () => {
    if (!TTS_SPEEDS.includes(speedSelect.value)) return;
    const p = ls(K.tts, {}) || {};
    p.speed = speedSelect.value;
    save(K.tts, p);
  });
  const sel = el.querySelector('.tts-voice');
  if (sel) sel.addEventListener('change', () => {
    const p = ls(K.tts, {}) || {}; p.voice = sel.value; save(K.tts, p);
    ttsVoice = pickKoVoice();
    speak(TTS_SAMPLE, null);
  });
  const tb = el.querySelector('.tts-test');
  if (tb) tb.addEventListener('click', () => speak(TTS_SAMPLE, null));
}
function hasListen(q) { return !!(q && q.listen); }
function listenCardHtml(q) {
  return `<div class="listen-card__head">${t('listen.head')}</div>
    <div class="listen-card__btns">
      <button type="button" class="listen-play">${t('listen.play')}</button>
      <button type="button" class="listen-script">${t('listen.script')}</button>
    </div>
    <div class="listen-card__hint">${TTS ? t('listen.hint') : t('listen.no')}</div>
    <div class="listen-card__text hidden">${bi(q.listen, gl(q, 'listen'))}</div>`;
}
function wireListen(el, q) {
  const play = el.querySelector('.listen-play');
  const sc = el.querySelector('.listen-script');
  const tx = el.querySelector('.listen-card__text');
  let playing = false, heard = false;
  const idle = () => { playing = false; play.textContent = heard ? t('listen.replay') : t('listen.play'); };
  play.addEventListener('click', () => {
    if (playing) { stopSpeak(); idle(); return; }
    playing = true; heard = true; play.textContent = t('listen.stop');
    if (!speak(q.listen, idle)) { tx.classList.remove('hidden'); sc.textContent = t('listen.scriptHide'); idle(); }
  });
  sc.addEventListener('click', () => {
    tx.classList.toggle('hidden');
    sc.textContent = tx.classList.contains('hidden') ? t('listen.script') : t('listen.scriptHide');
  });
}

/* 구술 문항은 소리로 먼저 만나야 한다 — 2026-12-02 사용자 지적:
   "口试题为什么没有朗读的按钮啊 有的有有的没有".
   재생 단추는 q.listen(듣고 말하기 대본)이 달린 문항에만 있었다. 대본을 가진 것은
   사전평가 구술 40문항뿐이고 영주·귀화 구술 351문항에는 하나도 없어서, 종합평가
   구술 연습에서는 단추가 영영 안 보였다. 실제 구술시험은 감독관이 질문을 소리로
   읽어 주므로, 대본이 없는 구술 문항은 '문제 자체'를 읽어 준다.
   작문에는 달지 않는다 — 작문 문제는 시험장에서도 종이로 읽는다. */
function qSpeech(q) {
  if (!q || q.type !== 'oral') return '';
  /* 대본이 있으면 대본이 곧 들려야 하는 소리다. 듣고 말하기 재생기(.listen-card)가
     없는 화면(오답 노트·결과 복습)에서도 같은 단추로 대본을 들을 수 있게 한다. */
  if (q.listen) return speakable(q.listen);
  /* 화면용 꼬리표([지문 1] · [면접] 같은 것)는 읽지 않는다. 그대로 넘기면
     '대괄호 지문 일' 처럼 읽힌다.
     처음에는 맨 앞 하나만 뗐는데, 꼬리표가 글 중간에 오는 문항이 셋 있었다 —
     g1169 · g1170 의 '[질문]' 과 pa-ora016 의 '[과제 1]'. 거기서는 본문을 읽다가
     '대괄호 질문 대괄호' 를 소리 내어 읽었다(2026-12-02 감사에서 찾음).
     구술 문항 463개의 대괄호 묶음을 전부 세어 보니 27가지 모두 화면 꼬리표이고
     읽어야 할 내용이 들어 있는 것은 하나도 없었다. 그래서 자리를 가리지 않고 뗀다.
     스물넉 자 제한은 뒷날 대괄호 안에 진짜 내용이 들어와도 그것까지 지우지 않으려는
     울타리다(지금 가장 긴 꼬리표는 18자). */
  return speakable(String(qLabel(q.q) || '').replace(/\[[^\]]{1,24}\]/g, ' '));
}
function oralUi(key) {
  const labels = {
    ko: { question: '문제 보기', answer: '모범답안' },
    zh: { question: '查看题目', answer: '参考答案' },
    vi: { question: 'Xem câu hỏi', answer: 'Câu trả lời mẫu' },
    th: { question: 'ดูคำถาม', answer: 'คำตอบตัวอย่าง' }
  };
  return (labels[LANG] || labels.ko)[key];
}
function oralQuestionHtml(q, showNo) {
  if (q.otype === 'read') return questionHtml(q, showNo);
  if (q.otype === 'passage') {
    // Older comprehensive questions keep the passage and the follow-up in one field.
    // Only the final double break separates the question; earlier breaks belong to the text.
    const split = (text) => {
      const parts = String(text || '').split(/<br\s*\/?>(?:\s*<br\s*\/?>)+/i);
      return parts.length > 1 ? { article: parts.slice(0, -1).join('<br><br>'), ask: parts.at(-1) } : null;
    };
    const ko = split(q.q);
    if (ko && ko.article && ko.ask) {
      const article = {...q}, ask = {...q, gloss: undefined};
      for (const suffix of ['', '_zh', '_vi', '_th']) {
        const part = split(q['q' + suffix]);
        article['q' + suffix] = part ? part.article : '';
        // Some legacy translations contain only the question, not the passage.
        ask['q' + suffix] = part ? part.ask : (q['q' + suffix] || '');
      }
      return `<div class="oral-reading">${questionHtml(article, showNo)}</div>` +
        `<details class="oral-question"${TTS ? '' : ' open'}><summary>${oralUi('question')}</summary><div class="oral-question__text">${questionHtml(ask, false)}</div></details>`;
    }
  }
  return `<details class="oral-question"${TTS ? '' : ' open'}><summary>${oralUi('question')}</summary><div class="oral-question__text">${questionHtml(q, showNo)}</div></details>`;
}
function qSpeakHtml(q) {
  /* 음성합성이 없는 브라우저에서는 단추를 아예 내지 않는다. 문제 글은 이미 화면에
     있으니 listen.no 같은 대체 안내를 둘 자리가 없다. */
  if (!TTS || !qSpeech(q)) return '';
  return `<div class="q-speak-row"><button type="button" class="q-speak">${t('qspeak.play')}</button></div>`;
}
function wireQSpeak(el, q) {
  const b = el.querySelector('.q-speak');
  if (!b) return;
  let playing = false, heard = false;
  const idle = () => { playing = false; b.textContent = heard ? t('qspeak.replay') : t('qspeak.play'); };
  /* 쓰던 칸에서 초점이 빠지지 않게 한다 — 도움말·모범답안 단추와 같은 까닭이다. */
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', () => {
    if (playing) { stopSpeak(); idle(); return; }
    playing = true; heard = true; b.textContent = t('qspeak.stop');
    if (!speak(qSpeech(q), idle)) idle();
  });
}

/* =====================================================================
   작문 / 구술
   ===================================================================== */
function writingCacheKey() {
  return activeExam + '|' + writingType;
}
function writingQuestionsForView() {
  if (writingViewKey === writingCacheKey()) return writingViewList;
  return bankFullyLoaded ? byType(writingType) : [];
}
async function openWritingView(type) {
  if (type) writingType = type;
  syncSeg();
  writingViewKey = writingCacheKey();
  writingViewList = await loadExerciseQuestions({ type: writingType });
  renderWriting();
  showView('writing');
}
/* E: 원고지 작성법 카드(종합평가 nat/perm 작문 전용) — 기존 guide.show/hide 접이식 패턴 재사용 */
function wongojiCardHtml() {
  return `<button type="button" class="writing-card__guide-toggle">${t('guide.show')}</button>
    <div class="writing-card__guide hidden"><div class="wongoji-card__title">${t('wongoji.title')}</div>${t('wongoji.body')}</div>`;
}
function wireWongojiToggle(el) {
  const tg = el.querySelector('.writing-card__guide-toggle');
  const gd = el.querySelector('.writing-card__guide');
  tg.addEventListener('click', () => { gd.classList.toggle('hidden'); tg.textContent = gd.classList.contains('hidden') ? t('guide.show') : t('guide.hide'); });
}
/* 작문 연습에서 통계에 이미 넣은 문항. 카드 안에 두면 안 된다 —
   renderWriting 은 언어를 바꾸거나 작문/구술 탭을 누르거나 홈에서 다시 들어올 때마다
   카드를 통째로 버리고 새로 만들기 때문에(wrap.innerHTML = ''), 카드 안의 표시는
   그때마다 0 으로 돌아간다. 그러면 적어 둔 글이 되살아난 칸을 한 번 눌렀다 빼기만 해도
   같은 답이 또 쌓여, 학습 통계의 정답률과 '작문' 막대가 한없이 내려간다.
   창을 닫을 때까지 기억한다. 한 문항은 한 번만 센다. */
const wsCountedIds = new Set();

/* 작문 칸 자동 채점 배선. 작문·구술 연습 카드와 오답 노트의 작문 카드가 함께 쓴다.

   채점은 저절로 돈다 — 누를 단추가 없다. 다만 글자를 칠 때마다 보여 주면 '가정통…'
   까지 쳤을 때 빨간 ❌ 가 떠서 다 쓰기도 전에 틀렸다고 한다. 그래서 아직 한 번도 안
   띄운 칸에서는 **맞았을 때만** 바로 띄우고, 칸을 벗어나면(다 썼다는 뜻) 맞든 틀리든
   띄운다. 한 번 띄운 뒤로는 고치는 대로 따라 바뀐다.

   언제 기록하는지는 화면마다 다르다.
   - 연습 카드: 한 문항에 한 번만(wsCountedIds). 고쳐 쓰는 것이 보통인데 글자마다
     쌓으면 한 문항이 정답률을 수십 번 깎는다.
   - 오답 카드(opts.single): 한 번 보여 준 문제에 한 번만. 오답 노트는 '두 번 연속
     맞히면 졸업' 이라 한 번 채점하면 칸을 잠그고 '다시 풀기' 를 눌러야 다시 받는다
     (아래 armed 주석 참고). 예전 주석은 `opts.perChange` 라는 없는 이름으로 그 반대를
     적고 있었다 — 그 이름은 코드 어디에도 없다. 2026-11-10 에 바로잡았다.
   onGraded 는 기록한 직후 불린다(오답 카드가 뱃지와 졸업 표시를 다시 그린다). */
function wireWriteGrading(card, q, opts) {
  const o = opts || {};
  const slot = card.querySelector('.writing-card__auto');
  const box = card.querySelector('textarea');
  if (!slot || !box) return null;
  let shown = false;
  /* 오답 카드(single): 한 번 보여 준 문제에 한 번만 답한다. 객관식 오답 카드가
     보기를 눌러 채점하고 나면 보기를 잠그고 '다시 풀기' 를 내주는 것과 같다.
     이 규칙이 없으면 두 가지가 한꺼번에 어긋난다 —
       · 같은 답을 그대로 다시 써도 '글이 안 바뀌었다' 며 안 세어 그 자리에서 졸업이 안 되고,
       · 반대로 '힘들 정도로' → '걷기도 힘들 정도로' 처럼 둘 다 정답인 꼴로 손만 대면
         한 번 쓴 답이 두 번 맞힌 것으로 세어져 바로 졸업해 버린다.
     한 번 채점하면 칸을 잠그고(armed=false), 다시 쓰려면 '다시 풀기' 를 누르게 한다. */
  let armed = true;
  /* 연습 카드: 열 때 칸에 들어 있던 글. 그것을 그대로 두고 칸만 들락거린 것은 새로 쓴
     것이 아니므로 세지 않는다. 예전에는 열자마자 '이미 센 것' 으로 표시해 버려서,
     한 번이라도 적어 둔 적이 있는 문항은 그 뒤로 무엇을 쓰든 영영 기록되지 않았다 —
     정작 많이 연습한 문항일수록 틀려도 오답 노트에 안 들어갔다. */
  const restored = wsNorm(box.value);
  const grade = (why) => {
    if (!box.value.trim()) { shown = false; slot.innerHTML = ''; return; }
    const r = wsScore(q, box.value);
    if (!r) return;
    if (!shown && why === 'input' && r.frac < 1) return;
    shown = true;
    slot.innerHTML = autoBox(q, r);
    if (why !== 'blur') return;
    const count = o.single ? armed : (!wsCountedIds.has(q.id) && wsNorm(box.value) !== restored);
    if (!count) return;
    if (o.single) armed = false; else wsCountedIds.add(q.id);
    recordWriting(q, r.frac);
    if (o.onGraded) o.onGraded(r);
  };
  /* 틀린 답은 다 쓰기 전에 ❌ 를 띄우지 않으려고 blur 까지 기다린다. 그런데 휴대폰에서는
     blur 가 영영 안 오는 수가 있어서 판정이 아예 안 나왔다 — 사용자가 말한
     "자동 평가가 있었는데 없어졌다" 가 이것이다. 그래서 blur 말고 '손을 멈춘 지 1.2초'
     로도 띄운다. 기록은 그대로 blur 에서만 한다 — 쓰다 멈춘 것을 제출로 보면 안 된다.
     종합평가 쪽은 이 차이가 더 크다. 거기서는 ①②③④ 소주제 표시와 분량·문체 점검이
     통째로 이 상자 안에 있는데, 네 갈래를 다 건드리고 130자를 넘기기 전에는 frac 이
     1 이 아니라서 글을 쓰는 내내 아무것도 안 보였다. 2026-11-10. */
  let idleT = null;
  const armIdle = () => {
    if (idleT) clearTimeout(idleT);
    idleT = setTimeout(() => { idleT = null; grade('idle'); }, 1200);
  };
  box.addEventListener('input', () => { grade('input'); armIdle(); });
  /* 방금 누른 자리가 이 카드 안이었는지. relatedTarget 만으로는 모자란다 —
     사파리·파이어폭스는 단추를 눌러도 초점을 주지 않아 blur 의 relatedTarget 이 비어 오고,
     그러면 '카드 밖으로 나갔다' 로 읽혀 쓰다 만 글이 채점된다. 삭제(✕)가 특히 나쁘다:
     확인 창을 취소해도 틀린 횟수와 통계 한 줄이 남는다.
     mousedown 은 blur 보다 먼저 일어나므로 그때 표시해 두고 그 턴이 끝나면 지운다. */
  let pressInCard = false;
  /* 눌린 것이 **단추**일 때만 '아직 쓰는 중' 으로 본다. 예전에는 카드 안 어디를 눌러도
     이 표시가 켜졌다. 휴대폰에서 글을 쓰고 카드 빈 곳을 눌러 자판을 내리는 것이 가장
     흔한 동작인데, 그 blur 가 통째로 버려져 틀린 답에 아무 판정도 안 나왔다.
     막으려던 것은 '도움말 보기'·'모범답안 보기'·'✕' 를 누른 경우뿐이다. 2026-11-10. */
  const markPress = (e) => {
    const tgt = e.target;
    if (!(tgt && tgt.closest && tgt.closest('button'))) return;
    pressInCard = true;
    setTimeout(() => { pressInCard = false; }, 0);
  };
  card.addEventListener('mousedown', markPress, true);
  /* 터치 기기는 mousedown 이 blur 보다 늦게 와서 제때 못 막는다. touchstart 로도 본다. */
  card.addEventListener('touchstart', markPress, { capture: true, passive: true });
  box.addEventListener('blur', (e) => {
    /* blur 는 다른 앱으로 창을 옮길 때도 일어난다. 그때까지 친 글을 '다 썼다' 로 보면
       사전을 찾으러 잠깐 나갔다 온 사람에게 ❌ 를 띄우고 통계에 0 을 박아 버린다. */
    if (!document.hasFocus()) return;
    /* '도움말 보기'·'모범답안 보기'는 이 칸 바로 밑에 있다. 누르면 칸에서 초점이
       빠지면서 blur 가 먼저 일어난다. 쓰다 말고 도움말을 열어 본 것까지 '다 썼다'
       로 보면 '가정통' 까지 친 글에 ❌ 를 띄우고 통계에 0 을 박는다.
       힌트를 뺀 자리를 그 두 단추로 메워 놓고 누르는 것을 벌로 만들 수는 없다.
       이 카드 안으로 초점이 옮겨 간 것이면 아직 쓰는 중이다. */
    if (e.relatedTarget && card.contains(e.relatedTarget)) return;
    if (pressInCard) return;
    grade('blur');
  });
  /* 지난번에 적어 둔 글이 있으면 열자마자 지금 몇 점인지 보여 준다(기록은 안 한다). */
  grade('restore');
  /* 오답 카드가 '다시 풀기' 로 칸을 비우고 다시 받을 때 쓴다. */
  return { rearm() { if (idleT) { clearTimeout(idleT); idleT = null; } armed = true; shown = false; slot.innerHTML = ''; box.value = ''; } };
}

function renderWriting() {
  /* 목록을 새로 그리면 재생 중이던 .q-speak 단추가 사라진다. 소리는 DOM 과 무관하게
     계속 나므로, 끊지 않으면 화면에 멈출 단추가 없는 채로 한국어가 끝까지 읽힌다
     (가장 긴 구술 문항은 329자다). 언어를 바꿀 때(refreshView)가 특히 그렇다 —
     새로 그려진 단추는 '들어 보기' 로 돌아가 있는데 소리는 앞의 것이 계속 난다. */
  stopSpeak();
  const list = writingQuestionsForView().slice();
  list.sort((a, b) => Number(b.practiceLevel === 'advanced') - Number(a.practiceLevel === 'advanced'));
  // E: 원고지 카드는 작문 탭 + 종합평가(nat/perm)에서만, 목록 위에 한 번만 표시(문항마다 반복하지 않음)
  const wp = $('wongojiPractice');
  const showWongoji = writingType === 'writing' && (activeExam === 'nat' || activeExam === 'perm');
  wp.classList.toggle('hidden', !showWongoji);
  if (showWongoji) { wp.innerHTML = wongojiCardHtml(); wireWongojiToggle(wp); }
  /* 소리 설정은 구술 탭에서만. 목록이 비어 있어도 보여야 하므로 아래 early return 앞에 둔다. */
  const ts = $('ttsSetup');
  const showTts = writingType === 'oral' && !!TTS;
  ts.classList.toggle('hidden', !showTts);
  if (showTts) { ts.innerHTML = ttsSetupHtml(); wireTtsSetup(ts); }
  const drafts = ls(ekey(K.drafts), {});
  const wrap = $('writingList'); wrap.innerHTML = '';
  if (!list.length) { wrap.innerHTML = `<div class="empty">${t('writing.empty')}</div>`; return; }
  const isOralMode = writingType === 'oral';
  list.forEach((q) => {
    const card = document.createElement('div');
    card.className = 'writing-card' + (isOralMode ? ' writing-card--oral' : '');
    const isWriting = q.type === 'writing';
    /* 작문 채점 — 쓴 글을 문항의 정답 자료와 대조한다.
       그때까지 작문 카드에는 판정이 하나도 없었다. 구술 카드에는 '스스로 평가' 세 단추가
       있는데 작문은 글을 적어도 맞았는지 알 길이 없었다(모범답안을 펼쳐 눈으로 견주는 것이
       전부였다). 채점기(wsScore)와 채점 자료는 모의고사 결과 화면에서 이미 쓰고 있었고
       연결만 빠져 있었다. 자료가 없는 문항은 구술과 같은 세 단추로 넘긴다. */
    const canAuto = isWriting && wsCanScore(q);
    // A6: 구술 = "가리고 말하기" — 질문 표시 → 낭독 안내 → 모범답안 보기 → 자가확인 3버튼
    const oralSelf = ((isOralMode && q.model) || (isWriting && !canAuto && q.model)) ? `
      <div class="oral-self">
        <span class="oral-self__label">${t('oral.selfHead')}</span>
        <div class="oral-self__btns">
          <button type="button" class="oral-btn" data-frac="1">${t('oral.good')}</button>
          <button type="button" class="oral-btn" data-frac="0.5">${t('oral.mid')}</button>
          <button type="button" class="oral-btn" data-frac="0">${t('oral.poor')}</button>
        </div>
      </div>` : '';
    card.innerHTML = `
      ${hasListen(q) ? `<div class="listen-card">${listenCardHtml(q)}</div>` : ''}
      ${hasListen(q) ? '' : qSpeakHtml(q)}
      <div class="writing-card__q">${isOralMode ? oralQuestionHtml(q, false) : questionHtml(q, false)}</div>
      ${isWriting ? `<textarea data-id="${q.id}" placeholder="${writingPlaceholder(q, 'writing.draftPh')}">${drafts[q.id] || ''}</textarea>
        <div class="writing-card__meta"><span class="writing-card__count">0${CHAR_UNIT[LANG] || '자'}</span></div>` : ''}
      ${canAuto ? '<div class="writing-card__auto"></div>' : ''}
      ${q.guide ? `<button class="writing-card__guide-toggle">${t('guide.show')}</button>
      <div class="writing-card__guide hidden">${bi(q.guide, gl(q, 'guide'))}</div>` : ''}
      ${q.model && !(q.type === 'oral' && q.otype === 'read') ? `<button class="writing-card__model-toggle">${isOralMode ? t('oral.hideModel') : t('model.show')}</button>
      <div class="writing-card__model${isOralMode ? '' : ' hidden'}">${bi(q.model, gl(q, 'model'))}</div>` : ''}
      ${oralSelf}`;
    if (isWriting) {
      const ta = card.querySelector('textarea'); const cnt = card.querySelector('.writing-card__count');
      const upd = () => { const n = ta.value.length; cnt.textContent = t('count.char', n); cnt.classList.toggle('over', !isPreWriting(q) && n > 200); };
      ta.addEventListener('input', () => { upd(); const d = ls(ekey(K.drafts), {}); d[q.id] = ta.value; save(ekey(K.drafts), d); });
      upd();
    }
    if (canAuto) wireWriteGrading(card, q);
    /* 도움말·모범답안을 눌러도 쓰던 칸에서 초점이 빠지지 않게 한다. 읽고 나서 그대로
       이어 쓸 수 있고, 단추에 초점을 주지 않는 브라우저(사파리)와 주는 브라우저(크롬)가
       같게 움직인다. mousedown 만 막으므로 누르는 것 자체는 그대로 된다. */
    card.querySelectorAll('.writing-card__guide-toggle, .writing-card__model-toggle')
      .forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
    if (hasListen(q)) wireListen(card.querySelector('.listen-card'), q);
    else wireQSpeak(card, q);
    const tg = card.querySelector('.writing-card__guide-toggle'); const gd = card.querySelector('.writing-card__guide');
    if (tg && gd) tg.addEventListener('click', () => { gd.classList.toggle('hidden'); tg.textContent = gd.classList.contains('hidden') ? t('guide.show') : t('guide.hide'); });
    const mtg = card.querySelector('.writing-card__model-toggle');
    if (mtg) {
      const md = card.querySelector('.writing-card__model');
      const showLbl = isOralMode ? t('oral.reveal') : t('model.show');
      const hideLbl = isOralMode ? t('oral.hideModel') : t('model.hide');
      mtg.addEventListener('click', () => { md.classList.toggle('hidden'); mtg.textContent = md.classList.contains('hidden') ? showLbl : hideLbl; });
    }
    /* A6: 자가확인 3버튼 → 학습 통계 + 오답 노트.
       2026-12-02 사용자 결정으로 구술도 오답 노트에 넣는다(아래 applyMockGrade 주석 참조).
       여기는 단추를 몇 번이고 다시 누를 수 있는 자리다. 그대로 두면 '부족' 을 세 번
       누른 것이 틀린 횟수 3 이 되고 홈 뱃지까지 부풀린다. 그래서 모의고사 결과 화면
       (applyMockGrade)과 같은 방식으로, 누르기 직전의 원장을 떠 두었다가 생각을
       바꾸면 떠 둔 것으로 되돌린 뒤 새 평가를 적용한다. */
    let prevGrade = null;
    card.querySelectorAll('.oral-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const frac = parseFloat(btn.dataset.frac);
        if (prevGrade && prevGrade.frac === frac) return;   // 같은 단추를 또 눌렀다
        if (prevGrade) { unrecordSelfGrade(q, prevGrade.frac); wrongRestore(q.id, prevGrade.snap); }
        prevGrade = { frac, snap: wrongSnap(q.id) };
        card.querySelectorAll('.oral-btn').forEach((b) => b.classList.toggle('is-on', b === btn));
        recordWriting(q, frac);
        toast(t('oral.saved'));
      });
    });
    wrap.appendChild(card);
  });
}
/* A6: 구술 자가확인·작문 채점 결과를 통계에 기록
   (잘함=정답, 보통=반영 부분정답, 부족=오답 취급). 영역은 q.category 를 따르므로
   작문 문항은 '작문' 에, 구술 문항은 '구술' 에 쌓인다. */
/* 작문·구술 채점 결과를 남긴다 — 학습 통계와 오답 노트 둘 다.
   (구술이 여기로 들어온 것은 2026-12-02 부터다. applyMockGrade 주석 참조.)
   2026-11-05. 사용자 물음: "작문은 틀려도 왜 안 틀린 걸로 치나."
   그때까지 틀린 작문은 어디에도 쌓이지 않았다. 객관식은 틀리면 오답 노트에 들어가
   다시 풀 수 있는데 작문은 들어가지 않아 다시 볼 방법이 없었고, 모의고사에서 쓴
   작문은 학습 통계에도 들어가지 않았다(채점은 결과 화면에서 하고 있었는데도).
   반타작(0.5 — 문형은 맞고 표현이 어긋난 것)도 틀린 쪽으로 센다. 더 연습해야 하는
   것은 맞은 것과 다르다. recordSelfGrade 의 기준(frac >= 1)과 같게 둔다. */
function recordWriting(q, frac) {
  recordSelfGrade(q, frac);
  if (frac >= 1) removeWrong(q.id); else addWrong(q.id);
}

/* ── 모의고사 결과 화면의 채점 적용 ─────────────────────────────────
   2026-11-06. 사용자 말: "선택 하나, 작문 하나 틀렸는데 결과는 하나만 틀렸다고 나온다."
   까닭이 둘이었다.
     ① 자가채점 단추(.sg-btn)가 mockSelfGrade 만 고치고 원장·통계에는 손대지 않았다.
        '부족' 을 눌러 아래 점수칸이 0 으로 바뀌어도 오답 노트에는 안 들어갔다.
     ② 채점 자료(accept·parts)가 없는 작문은 자동채점이 null 을 돌려주므로 ❌ 상자도,
        기록도 아예 없었다. 화면에는 작문 "— / 3" 이라고만 떴다. 그것이 사용자가 말한
        "작문이 점수에 안 들어간다" 이다. ②는 ①을 고치면 자가채점으로 메울 수 있다.

   단추는 다시 누를 수 있으므로 적용 직전의 원장 항목을 떠 두었다가, 생각을 바꾸면
   떠 둔 것으로 되돌린 뒤 새 점수를 적용한다. 그래야 '부족 → 잘 씀' 으로 고쳤을 때
   틀린 횟수가 남거나 통계가 두 줄 쌓이지 않는다. */
function wrongSnap(id) {
  const e = loadWrong()[id];
  return e ? { miss: e.miss, streak: e.streak, last: e.last } : null;
}
function wrongRestore(id, snap) {
  const w = loadWrong();
  if (snap) w[id] = snap; else delete w[id];
  save(ekey(K.wrong), w);
}
/* recordSelfGrade 가 더한 한 줄을 도로 뺀다 */
function unrecordSelfGrade(q, frac) {
  const s = ls(ekey(K.stats), { total: 0, correct: 0, cat: {} });
  const ok = frac >= 1;
  s.total = Math.max(0, s.total - 1);
  if (ok) s.correct = Math.max(0, s.correct - 1);
  const c = s.cat[q.category || '구술'];
  if (c) { c.t = Math.max(0, c.t - 1); if (ok) c.c = Math.max(0, c.c - 1); }
  save(ekey(K.stats), s);
}
/* 작문도 구술도 통계와 오답 노트 둘 다에 올린다.
   2026-11 까지는 구술을 통계에만 넣었다. 그때 적어 둔 까닭은 "구술은 보기를 골라 다시
   푸는 꼴이 아니라 오답 노트에 넣어도 읽어 보는 카드밖에 되지 않는다" 였는데,
   2026-12-02 에 구술 카드에 읽어 주기 단추(.q-speak)가 생기면서 그 까닭이 없어졌다 —
   이제 오답 노트의 구술 카드에서 문제를 듣고, 소리 내어 다시 답하고, 스스로 평가까지
   할 수 있다. 사용자에게 물어 "구술도 넣는다" 로 정했다.
   졸업 규칙은 작문과 같다(removeWrong: 연속 2회 잘함이면 원장에서 빠진다).
   오답 '다시 풀기' 시험에는 여전히 안 들어간다 — wrongQuizList() 가 객관식만 거른다. */
function applyMockGrade(q, frac) {
  if (!q) return;
  const keepsLedger = q.type === 'writing' || q.type === 'oral';
  const prev = mockGradeSnap[q.id];
  if (prev) {
    if (prev.frac === frac) return;          // 같은 단추를 또 눌렀다
    unrecordSelfGrade(q, prev.frac);
    if (keepsLedger) wrongRestore(q.id, prev.snap);
  }
  mockGradeSnap[q.id] = { frac, snap: keepsLedger ? wrongSnap(q.id) : null };
  if (keepsLedger) recordWriting(q, frac); else recordSelfGrade(q, frac);
}

function recordSelfGrade(q, frac) {
  const s = ls(ekey(K.stats), { total: 0, correct: 0, cat: {} });
  const ok = frac >= 1;
  s.total++; if (ok) s.correct++;
  const cat = q.category || '구술';
  s.cat[cat] = s.cat[cat] || { t: 0, c: 0 };
  s.cat[cat].t++; if (ok) s.cat[cat].c++;
  save(ekey(K.stats), s);
}

/* =====================================================================
   통계
   ===================================================================== */
/* 문항별로 '풀어 봤는지' 를 남긴다. 지금까지는 영역별 정답률만 쌓고 있어서,
   아직 한 번도 안 나온 문항이 무엇인지 알 길이 없었다. 모의고사는 실제 시험처럼
   영역 비율을 맞추므로(귀화는 교육이 회당 1문항인데 교육 문항은 82개다) 가만히 두면
   어떤 영역은 몇 해를 풀어도 다 못 본다. 이 기록이 있어야 안 본 것부터 내보낼 수 있다. */
function markSeen(id) {
  if (!id) return;
  const cur = ls(ekey(K.seen), []);
  if (cur.indexOf(id) >= 0) return;
  cur.push(id); save(ekey(K.seen), cur);
}
function seenSet() { try { return new Set(ls(ekey(K.seen), [])); } catch (e) { return new Set(); } }

function recordAnswer(q, ok) {
  markSeen(q && q.id);
  const s = ls(ekey(K.stats), { total: 0, correct: 0, cat: {} });
  s.total++; if (ok) s.correct++;
  s.cat[q.category] = s.cat[q.category] || { t: 0, c: 0 };
  s.cat[q.category].t++; if (ok) s.cat[q.category].c++;
  save(ekey(K.stats), s);
}
function renderStats() {
  const s = ls(ekey(K.stats), { total: 0, correct: 0, cat: {} });
  const acc = s.total ? Math.round((s.correct / s.total) * 100) : 0;
  $('statsBox').innerHTML = `
    <div class="stat"><div class="stat__num">${s.total}</div><div class="stat__label">${t('stats.total')}</div></div>
    <div class="stat"><div class="stat__num">${acc}%</div><div class="stat__label">${t('stats.acc')}</div></div>`;
  // 영역별 정답률 막대 + "이 영역만 연습" 버튼(해당 영역에 MC 문항이 있을 때만)
  const mcCats = new Set(
    bankFullyLoaded
      ? mcOnly().map((q) => q.category)
      : (catalogExam().categories || []).filter((c) => c.mc).map((c) => c.category)
  );
  const hl = $('historyList');
  hl.innerHTML = '';
  /* 영역 목록은 '풀어 본 영역' 이 아니라 '이 시험의 모든 영역' 으로 만든다.
     한 번도 안 건드린 영역이 목록에서 통째로 빠지면, 바로 그 영역을 안 하고 있다는
     사실이 화면에 안 보인다. 함께 '본 문항 N/M' 을 적어 어디가 비었는지 드러낸다. */
  const seen = seenSet();
  const totByCat = {}, seenByCat = {};
  if (bankFullyLoaded) {
    mcOnly().forEach((q) => {
      totByCat[q.category] = (totByCat[q.category] || 0) + 1;
      if (seen.has(q.id)) seenByCat[q.category] = (seenByCat[q.category] || 0) + 1;
    });
  } else {
    (catalogExam().categories || []).forEach((c) => { if (c.mc) totByCat[c.category] = c.mc; });
  }
  const catKeys = sortCats(Array.from(new Set(Object.keys(s.cat).concat(Object.keys(totByCat)))));
  if (catKeys.length) {
    const cb = document.createElement('div');
    cb.className = 'cat-breakdown cat-breakdown--stats';
    catKeys.forEach((c) => {
      const rec = s.cat[c] || { t: 0, c: 0 };
      const tt = rec.t, cc = rec.c; const p = tt ? Math.round((cc / tt) * 100) : 0;
      const row = document.createElement('div'); row.className = 'cat-row';
      const canPractice = mcCats.has(c);
      const tot = totByCat[c] || 0;
      const cover = tot ? `<span class="cat-row__cover">${t('stats.cover', seenByCat[c] || 0, tot)}</span>` : '';
      row.innerHTML =
        `<span class="cat-row__name">${catName(c)}</span>` +
        `<span class="cat-row__bar"><span style="width:${tt ? p : 0}%"></span></span>` +
        // 한 번도 안 푼 영역에 0% 를 적으면 '다 틀렸다' 로 읽힌다. 아직 안 했다는 뜻으로 줄표를 쓴다.
        `<span class="cat-row__val">${tt ? p + '%' : '—'}</span>` +
        cover +
        (canPractice ? `<button class="cat-row__practice" type="button">${t('stats.practiceCat')}</button>` : '');
      const btn = row.querySelector('.cat-row__practice');
      if (btn) btn.addEventListener('click', () => practiceCategory(c));
      cb.appendChild(row);
    });
    hl.appendChild(cb);
  }
  const hist = ls(ekey(K.history), []);
  if (!hist.length) { hl.insertAdjacentHTML('beforeend', `<div class="empty">${t('stats.noHistory')}</div>`); return; }
  hist.forEach((h) => { hl.insertAdjacentHTML('beforeend', `<div class="history-item"><span>${fmtDate(h.date)}</span><span class="history-item__score">${h.pct}${t('result.unit')} (${h.correct}/${h.total})</span></div>`); });
}

/* =====================================================================
   이벤트
   ===================================================================== */
function wireEvents() {
  $('homeBtn').addEventListener('click', () => { showView('home'); renderHome(); });
  $('syncBtn').addEventListener('click', () => sync({ silent: false }));
  $('langBtn').addEventListener('click', openLangPicker);
  document.querySelectorAll('#langSplash .lang-opt').forEach((b) => b.addEventListener('click', () => chooseLang(b.dataset.lang)));
  document.querySelectorAll('#trackSeg .seg__btn').forEach((b) => b.addEventListener('click', () => setExam(b.dataset.exam)));

  const tb = $('trialBtn');
  if (tb) tb.addEventListener('click', () => startTrialExam());
  document.querySelectorAll('[data-go]').forEach((el) => {
    el.addEventListener('click', () => {
      const go = el.dataset.go;
      if (go === 'home') { showView('home'); renderHome(); }
      else if (go === 'mock') showExamIntro();
      else if (go === 'practice') { renderCategories(); showView('practice'); }
      else if (go === 'writing') requireMembership(() => openWritingView('writing'));
      else if (go === 'wrong') requireMembership(() => { renderWrong(); showView('wrong'); }, { loadBank: true });
      else if (go === 'stats') { renderStats(); showView('stats'); }
      else if (go === 'typing') requireMembership(() => { window.location.href = 'typing/'; });
    });
  });

  // A3: 시험일 설정
  const edi = $('examDateInput');
  if (edi) edi.addEventListener('change', () => setExamDate(edi.value));
  const edc = $('examDateClear');
  if (edc) edc.addEventListener('click', clearExamDate);

  $('nextBtn').addEventListener('click', nextQuestion);
  $('fsBtn').addEventListener('click', toggleFullscreen);
  /* 화살표로도 넘긴다. '다음' 을 누르러 손을 옮기는 것이 번거롭다는 말이 있었다.
     글을 쓰는 중(작문·구술 칸)이나 창이 떠 있을 때는 끼어들지 않는다. */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (!quiz || quiz.scored) return;
    if ($('view-quiz').classList.contains('hidden')) return;
    if (!$('memberModal').classList.contains('hidden')) return;
    if (!$('langSplash').classList.contains('hidden')) return;
    const el = document.activeElement;
    if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    e.preventDefault();
    if (e.key === 'ArrowRight') nextQuestion(); else prevQuestion();
  });
  /* ESC 로 빠져나오거나 브라우저 단추로 들어와도 버튼 글씨가 맞아야 한다. */
  document.addEventListener('fullscreenchange', updateFsBtn);
  document.addEventListener('webkitfullscreenchange', updateFsBtn);
  $('prevBtn').addEventListener('click', prevQuestion);
  $('flagBtn').addEventListener('click', toggleFlag);
  $('navToggle').addEventListener('click', toggleNav);
  // 화면을 돌리거나 창을 넓히면 접힘 상태를 그 폭에 맞게 되돌린다
  /* 폭이 바뀌면 그 폭에 맞는 상태로 되돌린다. 넓어지면 펼치고, 좁아지면 접는다.
     한쪽만 처리하면 휴대폰을 가로로 들었다가 세로로 돌렸을 때 펼쳐진 채로 남아
     문제가 다시 화면 아래로 밀린다. */
  let navWasNarrow = navIsNarrow();
  window.addEventListener('resize', () => {
    const now = navIsNarrow();
    if (now === navWasNarrow) return;   // 경계를 넘을 때만 건드린다(사용자가 편 것을 뺏지 않는다)
    navWasNarrow = now;
    setNavCollapsed(now);
    placeSubmit();   // 좁아지면 답안지가 접히므로 제출을 아래 줄로 데려온다(그 반대도)
  });
  /* 창 크기가 바뀌거나 굴릴 때마다 답안지 높이를 다시 맞춘다. 굴리면 칸이 위로
     올라붙으므로 그만큼 더 길게 쓸 수 있다. rAF 로 한 번만 묶어서 돌린다. */
  window.addEventListener('resize', queueNavFit);
  window.addEventListener('scroll', queueNavFit, { passive: true });
  /* 제출 단추를 첫 문항부터 보여 주기로 했으므로(renderQuestion), 잘못 눌러 시험이
     끝나는 일이 생긴다. 남은 문항 수를 세어 함께 묻는다. */
  $('submitBtn').addEventListener('click', () => {
    if (!quiz) return;
    const left = quiz.list.reduce((n, q, i) => n + (isQuestionAnswered(i) ? 0 : 1), 0);
    if (quiz.phase !== 'oral') advanceExamPhase(true);
    else if (confirm(left ? t('confirm.submitN', left) : t('confirm.submit'))) gradeMock();
  });
  $('examStartBtn').addEventListener('click', () => requireMembership(startMockExam));
  $('resumeBanner').addEventListener('click', () => getMockSaveRaw()?.trial ? resumeMock() : requireMembership(resumeMock, { loadBank: true }));
  $('examResumeBtn').addEventListener('click', () => getMockSaveRaw()?.trial ? resumeMock() : requireMembership(resumeMock, { loadBank: true }));
  $('practiceResume').addEventListener('click', () => requireMembership(resumePractice, { loadBank: true }));
  $('writeInput').addEventListener('input', onWriteInput);

  window.addEventListener('pagehide', () => {
    saveMockProgress();
    savePracticeProgress();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      saveMockProgress();
      savePracticeProgress();
    }
  });

  $('writingSeg').querySelectorAll('.seg__btn').forEach((b) => { b.addEventListener('click', () => requireMembership(() => openWritingView(b.dataset.wt))); });

  $('startWrongBtn').addEventListener('click', () => requireMembership(() => startQuiz(shuffle(wrongQuizList()), 'wrong'), { loadBank: true }));
  $('clearWrongBtn').addEventListener('click', () => { if (confirm(t('confirm.clearWrong'))) { save(ekey(K.wrong), {}); renderWrong(); renderHome(); toast(t('toast.clearedWrong')); } });
  $('resetStatsBtn').addEventListener('click', () => { if (confirm(t('confirm.resetStats'))) { save(ekey(K.stats), { total: 0, correct: 0, cat: {} }); save(ekey(K.history), []); renderStats(); toast(t('toast.resetStats')); } });
}
function syncSeg() { $('writingSeg').querySelectorAll('.seg__btn').forEach((b) => { b.classList.toggle('seg__btn--active', b.dataset.wt === writingType); }); }

window.addEventListener('DOMContentLoaded', init);
