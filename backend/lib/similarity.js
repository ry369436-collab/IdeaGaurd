/**
 * IdeaGuard Semantic Similarity Engine (MongoDB Atlas + Local Fallback)
 *
 * Embedding generation:
 *  - Primary: Gemini Embedding API (text-embedding-004) when EMBEDDING_API_KEY / GEMINI_API_KEY is set.
 *  - Fallback: Deterministic 256-dim signed feature-hashed local concept vector.
 *
 * Similarity search:
 *  - Primary: MongoDB Atlas $vectorSearch when USE_ATLAS_VECTOR_SEARCH=true and index exists.
 *  - Fallback: Local cosine similarity math (+ TF-IDF concept overlap when using local vectors).
 */
import mongoose from 'mongoose';

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'both', 'but', 'by',
  'can', 'could', 'did', 'do', 'does', 'doing', 'during', 'each', 'few', 'for',
  'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers',
  'herself', 'him', 'himself', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it',
  'its', 'itself', 'just', 'make', 'may', 'me', 'more', 'most', 'my', 'myself',
  'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once', 'only', 'or', 'other',
  'our', 'ours', 'ourselves', 'out', 'over', 'own', 'project', 'proposed', 'same',
  'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'theirs',
  'them', 'themselves', 'then', 'there', 'these', 'they', 'this', 'those', 'through',
  'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what', 'when',
  'where', 'which', 'while', 'who', 'whom', 'why', 'will', 'with', 'would', 'you',
  'your', 'yours', 'yourself', 'yourselves', 'using', 'based', 'build', 'built',
  'create', 'develop', 'developed', 'provide', 'provides', 'help', 'helps', 'allow',
  'allows', 'enables', 'enable', 'solution', 'problem', 'statement',
]);

const CONCEPT_MAP = new Map([
  ['face', 'facial'], ['faces', 'facial'], ['facial', 'facial'],
  ['recognition', 'recognition'], ['recognize', 'recognition'],
  ['detect', 'detection'], ['detector', 'detection'], ['detection', 'detection'],
  ['camera', 'vision'], ['cameras', 'vision'], ['webcam', 'vision'], ['video', 'vision'],
  ['image', 'vision'], ['images', 'vision'], ['computer-vision', 'vision'], ['opencv', 'vision'],
  ['attend', 'attendance'], ['attendance', 'attendance'], ['present', 'attendance'],
  ['rollcall', 'attendance'], ['absent', 'attendance'],
  ['automate', 'automated'], ['automated', 'automated'], ['automatic', 'automated'],
  ['automatically', 'automated'], ['smart', 'automated'],
  ['intelligent', 'ai'], ['ai', 'ai'], ['artificial', 'ai'],
  ['ml', 'ml'], ['machine', 'ml'], ['learning', 'ml'],
  ['deep', 'dl'], ['neural', 'dl'], ['cnn', 'dl'], ['yolo', 'dl'], ['facenet', 'dl'],
  ['student', 'student'], ['students', 'student'],
  ['classroom', 'class'], ['classrooms', 'class'], ['class', 'class'], ['lecture', 'class'],
  ['campus', 'campus'], ['university', 'campus'], ['college', 'campus'], ['school', 'campus'],
  ['chatbot', 'assistant'], ['bot', 'assistant'], ['assistant', 'assistant'], ['qa', 'assistant'],
  ['llm', 'llm'], ['rag', 'rag'], ['retrieval', 'rag'],
  ['plagiarism', 'similarity'], ['duplicate', 'similarity'], ['similarity', 'similarity'],
  ['semantic', 'semantic'], ['embedding', 'embedding'], ['embeddings', 'embedding'],
  ['vector', 'vector'], ['health', 'healthcare'], ['healthcare', 'healthcare'],
  ['medical', 'healthcare'], ['patient', 'patient'], ['patients', 'patient'],
  ['doctor', 'doctor'], ['hospital', 'healthcare'],
  ['diagnosis', 'diagnosis'], ['diagnose', 'diagnosis'], ['symptom', 'diagnosis'], ['symptoms', 'diagnosis'],
  ['traffic', 'traffic'], ['congestion', 'traffic'], ['parking', 'parking'],
  ['vehicle', 'vehicle'], ['vehicles', 'vehicle'], ['car', 'vehicle'], ['cars', 'vehicle'],
  ['blockchain', 'blockchain'], ['ethereum', 'blockchain'], ['solidity', 'blockchain'],
  ['ledger', 'blockchain'], ['smartcontract', 'blockchain'],
  ['expense', 'finance'], ['expenses', 'finance'], ['budget', 'finance'],
  ['finance', 'finance'], ['financial', 'finance'],
  ['tracker', 'tracking'], ['tracking', 'tracking'], ['track', 'tracking'],
  ['monitor', 'monitoring'], ['monitoring', 'monitoring'],
  ['realtime', 'realtime'], ['real-time', 'realtime'],
  ['dashboard', 'dashboard'], ['portal', 'dashboard'], ['platform', 'platform'],
  ['system', 'system'], ['application', 'app'], ['app', 'app'],
  ['mobile', 'mobile'], ['android', 'mobile'], ['ios', 'mobile'], ['flutter', 'mobile'],
  ['iot', 'iot'], ['sensor', 'iot'], ['sensors', 'iot'], ['esp32', 'iot'],
  ['arduino', 'iot'], ['raspberry', 'iot'],
  ['waste', 'waste'], ['garbage', 'waste'], ['trash', 'waste'], ['recycle', 'waste'], ['recycling', 'waste'],
  ['energy', 'energy'], ['power', 'energy'], ['electricity', 'energy'], ['solar', 'solar'],
  ['farm', 'agriculture'], ['farming', 'agriculture'], ['crop', 'agriculture'], ['crops', 'agriculture'],
  ['agriculture', 'agriculture'], ['soil', 'agriculture'],
  ['resume', 'career'], ['interview', 'career'], ['job', 'career'], ['jobs', 'career'], ['placement', 'career'],
  ['disaster', 'emergency'], ['emergency', 'emergency'], ['flood', 'emergency'],
  ['alert', 'alert'], ['alerts', 'alert'], ['notify', 'alert'], ['notification', 'alert'],
  ['mental', 'wellness'], ['mood', 'wellness'], ['stress', 'wellness'], ['therapy', 'wellness'], ['wellness', 'wellness'],
  ['translate', 'translation'], ['translation', 'translation'], ['multilingual', 'translation'],
  ['speech', 'audio'], ['voice', 'audio'], ['audio', 'audio'],
  ['sign', 'signlanguage'], ['gesture', 'signlanguage'],
  ['recommender', 'recommendation'], ['recommendation', 'recommendation'], ['recommend', 'recommendation'],
  ['predict', 'prediction'], ['prediction', 'prediction'], ['forecast', 'prediction'], ['forecasting', 'prediction'],
  ['classify', 'classification'], ['classification', 'classification'], ['classifier', 'classification'],
  ['fraud', 'fraud'], ['scam', 'fraud'], ['phishing', 'security'],
  ['cybersecurity', 'security'], ['security', 'security'], ['intrusion', 'security'],
  ['supply', 'supplychain'], ['inventory', 'supplychain'], ['logistics', 'supplychain'],
]);

function lightStem(word) {
  if (word.length <= 3) return word;
  if (word.endsWith('ing') && word.length > 5) return word.slice(0, -3);
  if (word.endsWith('tion') && word.length > 6) return word.slice(0, -4) + 't';
  if (word.endsWith('ies') && word.length > 4) return word.slice(0, -3) + 'y';
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('ed') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 3) return word.slice(0, -1);
  return word;
}

export function buildIdeaText(idea) {
  return `Title: ${(idea.projectTitle || '').trim()}\nProblem Statement: ${(idea.problemStatement || '').trim()}\nProposed Solution: ${(idea.description || '').trim()}\nTech Stack: ${(idea.techStack || '').trim()}`;
}

export function tokenizeRaw(text) {
  return (text || '')
    .toLowerCase()
    .replace(/real[- ]time/g, 'realtime')
    .replace(/computer[- ]vision/g, 'computer-vision')
    .replace(/machine[- ]learning/g, 'machine learning')
    .replace(/[^a-z0-9\-+# ]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^-+|-+$/g, ''))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export function canonicalizeToken(token) {
  if (CONCEPT_MAP.has(token)) return CONCEPT_MAP.get(token);
  const stemmed = lightStem(token);
  if (CONCEPT_MAP.has(stemmed)) return CONCEPT_MAP.get(stemmed);
  return stemmed;
}

const HASH_DIM = 256;

function fnv1a(str, seed = 2166136261) {
  let hash = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function normalizeVector(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm === 0) return vec;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function generateLocalEmbedding(idea) {
  const vec = new Float64Array(HASH_DIM);
  const sections = [
    { text: idea.projectTitle || '', weight: 2.2 },
    { text: idea.problemStatement || '', weight: 1.5 },
    { text: idea.description || '', weight: 1.2 },
    { text: idea.techStack || '', weight: 0.9 },
  ];
  for (const sec of sections) {
    const canon = tokenizeRaw(sec.text).map(canonicalizeToken);
    for (let i = 0; i < canon.length; i++) {
      const tok = canon[i];
      const h1 = fnv1a(`u:${tok}`);
      const sign1 = fnv1a(`s:${tok}`, 1337) % 2 === 0 ? 1 : -1;
      vec[h1 % HASH_DIM] += sign1 * sec.weight;
      if (i + 1 < canon.length) {
        const bg = `${tok}_${canon[i + 1]}`;
        const h2 = fnv1a(`b:${bg}`);
        const sign2 = fnv1a(`sb:${bg}`, 7919) % 2 === 0 ? 1 : -1;
        vec[h2 % HASH_DIM] += sign2 * sec.weight * 0.85;
      }
    }
  }
  return normalizeVector(Array.from(vec));
}

export function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    const a = Number(vecA[i]) || 0;
    const b = Number(vecB[i]) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }
  if (normA === 0 || normB === 0) return 0;
  return Math.max(0, Math.min(1, dot / (Math.sqrt(normA) * Math.sqrt(normB))));
}

function buildTermFreq(idea) {
  const tf = new Map();
  const displayLabels = new Map();
  const sections = [
    { text: idea.projectTitle || '', weight: 2.4 },
    { text: idea.problemStatement || '', weight: 1.6 },
    { text: idea.description || '', weight: 1.2 },
    { text: idea.techStack || '', weight: 0.9 },
  ];
  for (const sec of sections) {
    const raw = tokenizeRaw(sec.text);
    for (let i = 0; i < raw.length; i++) {
      const r = raw[i];
      const c = canonicalizeToken(r);
      tf.set(c, (tf.get(c) || 0) + sec.weight);
      if (!displayLabels.has(c)) displayLabels.set(c, r);
      if (i + 1 < raw.length) {
        const c2 = canonicalizeToken(raw[i + 1]);
        const bgKey = `bg:${c} ${c2}`;
        tf.set(bgKey, (tf.get(bgKey) || 0) + sec.weight * 0.45);
      }
    }
  }
  for (const [k, v] of tf.entries()) {
    tf.set(k, 1 + Math.log(v));
  }
  return { tf, displayLabels };
}

export function computeLocalSimilarity(ideaA, ideaB, corpusDocs = []) {
  const a = buildTermFreq(ideaA);
  const b = buildTermFreq(ideaB);

  const allSets = corpusDocs.map((d) => new Set(tokenizeRaw(buildIdeaText(d)).map(canonicalizeToken)));
  const docCount = Math.max(allSets.length, 2);

  function idf(term) {
    if (term.startsWith('bg:')) return 1.35;
    let df = 0;
    for (const s of allSets) if (s.has(term)) df++;
    return Math.log((docCount + 1.5) / (df + 1)) + 1;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;
  const contributions = [];

  for (const [k, wa] of a.tf.entries()) {
    const weight = idf(k);
    const va = wa * weight;
    normA += va * va;
    if (b.tf.has(k)) {
      const vb = b.tf.get(k) * weight;
      const contrib = va * vb;
      dot += contrib;
      if (!k.startsWith('bg:')) {
        contributions.push({ key: k, label: a.displayLabels.get(k) || k, contrib });
      }
    }
  }
  for (const [k, wb] of b.tf.entries()) {
    const vb = wb * idf(k);
    normB += vb * vb;
  }
  const tfIdfCos = normA > 0 && normB > 0 ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;

  let uDot = 0;
  let uNormA = 0;
  let uNormB = 0;
  for (const [k, wa] of a.tf.entries()) {
    if (k.startsWith('bg:')) continue;
    const va = wa * idf(k);
    uNormA += va * va;
    if (b.tf.has(k)) {
      const vb = b.tf.get(k) * idf(k);
      uDot += va * vb;
    }
  }
  for (const [k, wb] of b.tf.entries()) {
    if (k.startsWith('bg:')) continue;
    const vb = wb * idf(k);
    uNormB += vb * vb;
  }
  const uniCos = uNormA > 0 && uNormB > 0 ? uDot / (Math.sqrt(uNormA) * Math.sqrt(uNormB)) : 0;

  const coreA = new Set(tokenizeRaw(`${ideaA.projectTitle || ''} ${ideaA.problemStatement || ''}`).map(canonicalizeToken));
  const coreB = new Set(tokenizeRaw(`${ideaB.projectTitle || ''} ${ideaB.problemStatement || ''}`).map(canonicalizeToken));
  let sharedCore = 0;
  for (const t of coreA) if (coreB.has(t)) sharedCore++;
  const denomCore = Math.min(coreA.size, coreB.size) || 1;
  const coreOverlap = sharedCore / denomCore;
  const jaccardCore = sharedCore / (coreA.size + coreB.size - sharedCore || 1);

  const combined = Math.max(0, Math.min(1, uniCos * 0.45 + tfIdfCos * 0.15 + coreOverlap * 0.3 + jaccardCore * 0.1));

  contributions.sort((x, y) => y.contrib - x.contrib);
  const overlapTerms = Array.from(new Set(contributions.slice(0, 8).map((c) => c.label)));

  return { score: Number(combined.toFixed(4)), overlapTerms };
}

export function extractOverlapTerms(ideaA, ideaB) {
  const aTokens = new Map();
  for (const r of tokenizeRaw(buildIdeaText(ideaA))) {
    const c = canonicalizeToken(r);
    if (!aTokens.has(c)) aTokens.set(c, r);
  }
  const bTokens = new Set(tokenizeRaw(buildIdeaText(ideaB)).map(canonicalizeToken));
  const shared = [];
  for (const [c, label] of aTokens.entries()) {
    if (bTokens.has(c)) shared.push(label);
  }
  return Array.from(new Set(shared)).slice(0, 8);
}

export async function generateEmbedding(idea) {
  const apiKey = (process.env.EMBEDDING_API_KEY || process.env.GEMINI_API_KEY || '').trim();
  const text = buildIdeaText(idea);

  if (apiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'models/text-embedding-004',
          content: { parts: [{ text }] },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const values = data?.embedding?.values;
        if (Array.isArray(values) && values.length > 0) {
          return { embedding: values, provider: 'gemini-text-embedding-004' };
        }
      }
      console.warn(`Gemini embedding API returned ${res.status}; falling back to local vector.`);
    } catch (err) {
      console.warn('Gemini embedding API failed; falling back to local vector:', err.message);
    }
  }

  return { embedding: generateLocalEmbedding(idea), provider: 'local-tfidf-concept' };
}

/**
 * Queries MongoDB Atlas Vector Search when enabled; gracefully falls back to
 * local cosine similarity math across all non-rejected submissions in the form.
 */
export async function evaluateSimilarityAgainstForm({
  SubmissionModel,
  formId,
  candidateIdea,
  threshold = 0.7,
  excludeSubmissionId = null,
}) {
  const { embedding, provider } = await generateEmbedding(candidateIdea);
  const formObjectId = new mongoose.Types.ObjectId(formId);
  const excludeObjectId =
    excludeSubmissionId && mongoose.Types.ObjectId.isValid(excludeSubmissionId)
      ? new mongoose.Types.ObjectId(excludeSubmissionId)
      : null;

  // Check if there are any peer submissions at all first
  const peerFilter = {
    formId: formObjectId,
    status: { $ne: 'REJECTED' },
    ...(excludeObjectId ? { _id: { $ne: excludeObjectId } } : {}),
  };

  let matches = null;
  let searchMode = 'cosine-fallback';

  // 1. Optional Atlas Vector Search path
  if (process.env.USE_ATLAS_VECTOR_SEARCH === 'true') {
    try {
      const indexName = process.env.ATLAS_VECTOR_INDEX || 'submission_embedding_index';
      const pipeline = [
        {
          $vectorSearch: {
            index: indexName,
            path: 'embedding',
            queryVector: embedding,
            numCandidates: 100,
            limit: 10,
            filter: { formId: formObjectId },
          },
        },
        {
          $match: {
            status: { $ne: 'REJECTED' },
            ...(excludeObjectId ? { _id: { $ne: excludeObjectId } } : {}),
          },
        },
        {
          $project: {
            projectTitle: 1,
            problemStatement: 1,
            description: 1,
            techStack: 1,
            teamName: 1,
            status: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ];
      const docs = await SubmissionModel.aggregate(pipeline);
      if (docs.length > 0) {
        searchMode = 'atlas-vector-search';
        matches = docs.map((peer) => {
          // Atlas vectorSearchScore for cosine is already mapped to [0, 1]
          const rawScore = Number(peer.score) || 0;
          const score = Math.max(0, Math.min(1, rawScore));
          return {
            id: peer._id.toString(),
            projectTitle: peer.projectTitle,
            snippet: (peer.description || peer.problemStatement || '').slice(0, 220),
            techStack: peer.techStack || '',
            teamName: peer.teamName || '',
            status: peer.status,
            similarityScore: Number(score.toFixed(4)),
            percentage: Math.round(score * 100),
            overlapTerms: extractOverlapTerms(candidateIdea, peer),
          };
        });
      }
    } catch (err) {
      console.warn('Atlas Vector Search unavailable; falling back to local cosine math:', err.message);
    }
  }

  // 2. Local cosine similarity math fallback (works on all MongoDB clusters & local MongoDB)
  const peers = matches ? null : await SubmissionModel.find(peerFilter).lean();

  if (!matches) {
    if (!peers || peers.length === 0) {
      return {
        embedding,
        provider,
        searchMode,
        maxSimilarityScore: 0,
        percentage: 0,
        threshold,
        thresholdPercentage: Math.round(threshold * 100),
        isFlagged: false,
        level: 'LOW',
        isFirstSubmission: true,
        matchedSubmissionId: null,
        matchedProjectTitle: '',
        matchedOverlapTerms: [],
        matches: [],
      };
    }

    const corpus = [candidateIdea, ...peers];
    matches = peers.map((peer) => {
      let score = 0;
      let overlapTerms = [];
      if (
        provider === 'gemini-text-embedding-004' &&
        peer.embeddingProvider === 'gemini-text-embedding-004' &&
        Array.isArray(peer.embedding) &&
        peer.embedding.length === embedding.length
      ) {
        score = cosineSimilarity(embedding, peer.embedding);
        overlapTerms = extractOverlapTerms(candidateIdea, peer);
      } else {
        const local = computeLocalSimilarity(candidateIdea, peer, corpus);
        score = local.score;
        overlapTerms = local.overlapTerms;
      }
      return {
        id: peer._id.toString(),
        projectTitle: peer.projectTitle,
        snippet: (peer.description || peer.problemStatement || '').slice(0, 220),
        techStack: peer.techStack || '',
        teamName: peer.teamName || '',
        status: peer.status,
        similarityScore: Number(score.toFixed(4)),
        percentage: Math.round(score * 100),
        overlapTerms,
      };
    });
  }

  matches.sort((a, b) => b.similarityScore - a.similarityScore);
  const top = matches[0];
  const maxSimilarityScore = top ? top.similarityScore : 0;
  const maxPct = Math.round(maxSimilarityScore * 100);
  const thresholdPct = Math.round(threshold * 100);

  let level = 'LOW';
  if (maxPct >= thresholdPct) level = 'HIGH';
  else if (maxPct >= 50) level = 'MODERATE';

  return {
    embedding,
    provider,
    searchMode,
    maxSimilarityScore,
    percentage: maxPct,
    threshold,
    thresholdPercentage: thresholdPct,
    isFlagged: maxSimilarityScore >= threshold,
    level,
    isFirstSubmission: matches.length === 0,
    matchedSubmissionId: top ? top.id : null,
    matchedProjectTitle: top ? top.projectTitle : '',
    matchedOverlapTerms: top ? top.overlapTerms : [],
    matches: matches.slice(0, 5),
  };
}
