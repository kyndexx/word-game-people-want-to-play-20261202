import { createLedger } from "./ledger.js";
import { createGame } from "./round.js";
import { playSplice } from "./view.js";

const ledger = createLedger();
const game = createGame(ledger);
playSplice(document.getElementById("stage"), game);
