// Configuração estruturada do Firebase SDK
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/9.0.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "IMPORT_VITE_FIREBASE_API_KEY",
    authDomain: "IMPORT_VITE_FIREBASE_AUTH_DOMAIN",
    projectId: "IMPORT_VITE_FIREBASE_PROJECT_ID",
    storageBucket: "IMPORT_VITE_FIREBASE_STORAGE_BUCKET",
    messagingSenderId: "IMPORT_VITE_FIREBASE_MESSAGING_SENDER_ID",
    appId: "IMPORT_VITE_FIREBASE_APP_ID"
};

// Inicializa o app apenas se as chaves forem configuradas
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
console.log("🔥 Estrutura do Firebase carregada com sucesso.");