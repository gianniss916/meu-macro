import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  setDoc,
  deleteDoc,
  collection,
  onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js';

// Cole aqui o mesmo firebaseConfig do seu "Meu Organizador"
const firebaseConfig = {
  apiKey: "AIzaSyDmKm0FRu6Fxqxx0J-Uco9cdgIDNcWgKRM",
  authDomain: "meu-organizador-190522.firebaseapp.com",
  projectId: "meu-organizador-190522",
  storageBucket: "meu-organizador-190522.firebasestorage.app",
  messagingSenderId: "314831646291",
  appId: "1:314831646291:web:45c4416e680ed9c5c0e0a6",
  measurementId: "G-84NWNH4WMC"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let dbInstance;
try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    })
  });
} catch {
  dbInstance = getFirestore(app);
}
export const db = dbInstance;

export function isFirebaseConfigured() {
  return (
    firebaseConfig.apiKey &&
    !firebaseConfig.apiKey.startsWith('SUA_') &&
    firebaseConfig.projectId &&
    !firebaseConfig.projectId.startsWith('SEU_')
  );
}

// Autenticacao
export function watchAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export function loginEmail(email, password) {
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export function registerEmail(email, password) {
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export function logoutUser() {
  return signOut(auth);
}

// Helpers de documentos no Firestore
export function subscribeModuleDoc(uid, moduleName, onData, onError) {
  const ref = doc(db, 'users', uid, 'modules', moduleName);
  return onSnapshot(
    ref,
    (snap) => onData(snap.exists() ? snap.data() : null, snap.metadata),
    (err) => onError && onError(err)
  );
}

export function saveModuleDoc(uid, moduleName, payload, merge = true) {
  const ref = doc(db, 'users', uid, 'modules', moduleName);
  return setDoc(ref, payload, { merge });
}

export function subscribeDietMonth(uid, monthKey, onData, onError) {
  const ref = doc(db, 'users', uid, 'diet_logs', monthKey);
  return onSnapshot(
    ref,
    (snap) => onData(snap.exists() ? snap.data() : { days: {} }, snap.metadata),
    (err) => onError && onError(err)
  );
}

export function saveDietMonth(uid, monthKey, payload) {
  const ref = doc(db, 'users', uid, 'diet_logs', monthKey);
  return setDoc(ref, payload, { merge: true });
}

// Fotos de evolucao (compativel com users/{uid}/photos/{photoId})
export function subscribePhotos(uid, onData, onError) {
  const col = collection(db, 'users', uid, 'photos');
  return onSnapshot(
    col,
    (snap) => {
      const list = snap.docs
        .map((d) => {
          const raw = d.data() || {};
          return {
            id: d.id,
            date: raw.date || raw.data || '',
            pose: raw.pose || raw.angle || raw.tipo || 'frente',
            weight: raw.weight ?? raw.peso ?? null,
            note: raw.note || raw.obs || '',
            dataUrl: raw.dataUrl || raw.image || raw.img || raw.url || '',
            createdAt: raw.createdAt || 0
          };
        })
        .filter((p) => Boolean(p.dataUrl))
        .sort((a, b) => {
          if (a.date !== b.date) return (b.date || '').localeCompare(a.date || '');
          return (b.createdAt || 0) - (a.createdAt || 0);
        });
      onData(list, snap.metadata);
    },
    (err) => onError && onError(err)
  );
}

export function savePhotoDoc(uid, photoId, payload) {
  const ref = doc(db, 'users', uid, 'photos', photoId);
  return setDoc(ref, payload, { merge: true });
}

export function deletePhotoDoc(uid, photoId) {
  const ref = doc(db, 'users', uid, 'photos', photoId);
  return deleteDoc(ref);
}

// Compressao via Canvas JPEG ~800px para manter leve no Firestore
export function compressPhotoToDataUrl(file, maxSide = 800, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler a imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem inválido.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
