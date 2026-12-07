import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, remove, onValue, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyC4ZjCuIJ9CCXTNAFRlvF70wbTsz327x0k",
  authDomain: "buffalo-gold-901dd.firebaseapp.com",
  databaseURL: "https://buffalo-gold-901dd-default-rtdb.firebaseio.com",
  projectId: "buffalo-gold-901dd",
  storageBucket: "buffalo-gold-901dd.firebasestorage.app",
  messagingSenderId: "71342761218",
  appId: "1:71342761218:web:5513f08949322399378e1b"
};

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });

export {
  app,
  db,
  auth,
  provider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut,
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  runTransaction
};
