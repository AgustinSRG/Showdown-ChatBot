/**
 * Decision maker
 */

'use strict';

class MoveDecision {
	constructor(moveId, target, mega, move, zmove, ultra, dynamax, terastallize, megax, megay) {
		this.type = "move";
		this.move = move || "struggle";
		this.moveId = moveId || 0;
		this.mega = mega || false;
		this.megax = megax || false;
		this.megay = megay || false;
		this.zmove = zmove || false;
		this.ultra = ultra || false;
		this.dynamax = dynamax || false;
		this.terastallize = terastallize || false;
		this.target = target;
	}
}

class SwitchDecision {
	constructor(pokeId, poke) {
		this.type = "switch";
		this.poke = poke || "pikachu";
		this.pokeId = pokeId || 0;
	}
}

class TeamDecision {
	constructor(team) {
		this.type = "team";
		this.team = team || [0, 1, 2, 3, 4, 5];
	}
}

class PassDecision {
	constructor() {
		this.type = "pass";
	}
}

class ShiftDecision {
	constructor() {
		this.type = "shift";
	}
}

exports.MoveDecision = MoveDecision;
exports.SwitchDecision = SwitchDecision;
exports.TeamDecision = TeamDecision;
exports.PassDecision = PassDecision;
exports.ShiftDecision = ShiftDecision;

function getMegaFlags(active, poke) {
	return {
		mega: !!((active && active.canMegaEvo) || (poke && poke.canMegaEvo)),
		megax: !!((active && active.canMegaEvoX) || (poke && poke.canMegaEvoX)),
		megay: !!((active && active.canMegaEvoY) || (poke && poke.canMegaEvoY)),
	};
}

function canMegaEvo(active, poke) {
	const flags = getMegaFlags(active, poke);
	return flags.mega || flags.megax || flags.megay;
}

function decisionUsesMega(des, active, poke) {
	if (!des) return false;
	if (!active && !poke) {
		return !!(des.mega || des.megax || des.megay);
	}
	const flags = getMegaFlags(active, poke);
	return (flags.mega && !!des.mega) || (flags.megax && !!des.megax) || (flags.megay && !!des.megay);
}

exports.getMegaFlags = getMegaFlags;
exports.canMegaEvo = canMegaEvo;
exports.decisionUsesMega = decisionUsesMega;

function findAnyNotNull(arr) {
	for (let el of arr) {
		if (el) {
			return el;
		}
	}
	return null;
}

function getFrontPlayers(battle) {
	let res = [];
	let self = battle.self.id;
	let selfTeam = parseInt(self.substr(1)) % 2;
	for (let id in battle.players) {
		if (id !== self) {
			let foeTeam = parseInt(id.substr(1)) % 2;
			if (selfTeam !== foeTeam) {
				res.push(battle.players[id]);
			}
		}
	}
	return res;
}

function getAdjacentPlayer(battle) {
	let self = battle.self.id;
	let selfTeam = parseInt(self.substr(1)) % 2;
	for (let id in battle.players) {
		if (id !== self) {
			let foeTeam = parseInt(id.substr(1)) % 2;
			if (selfTeam === foeTeam) {
				return battle.players[id];
			}
		}
	}
	return null;
}

function isTooFar(battle, a, b) {
	if (battle.gametype === 'triples') {
		return ((a === 0 && b === 0) || (a === 2 && b === 2));
	} else {
		return false;
	}
}

function combinateTeamPreview(array, i, values, solutions) {
	if (i >= array.length) {
		solutions.push(array.slice());
		return;
	}
	for (let j = 0; j < values.length; j++) {
		if (array.indexOf(values[j]) >= 0) continue; //Repeated
		array[i] = values[j];
		combinateTeamPreview(array, i + 1, values, solutions);
		array[i] = -1;
	}
}

function generateTeamCombinations(sideLength, requiredLength) {
	let comb = [];
	let values = [];
	let array = [];
	for (let i = 0; i < sideLength; i++) {
		values.push(i);
	}
	for (let i = 0; i < requiredLength; i++) {
		array.push(-1);
	}
	combinateTeamPreview(array, 0, values, comb);
	return comb;
}

function validateDecision(des) {
	let megaConsumed = false;
	let ultraConsumed = false;
	let zMoveConsumed = false;
	let dynamaxConsumed = false;
	let terastallizeConsumed = false;
	let shiftConsumed = false;
	let passed = true;
	let switched = [];
	for (let i = 0; i < des.length; i++) {
		if (des[i].mega || des[i].megax || des[i].megay) {
			if (megaConsumed) return false; // 2 mega evolutions at the same time
			megaConsumed = true;
		}
		if (des[i].ultra) {
			if (ultraConsumed) return false; // 2 ultra burst at the same time
			ultraConsumed = true;
		}
		if (des[i].zmove) {
			if (zMoveConsumed) return false; // Only one z-move per battle
			zMoveConsumed = true;
		}
		if (des[i].dynamax) {
			if (dynamaxConsumed) return false; // Only one dynamax per battle
			dynamaxConsumed = true;
		}
		if (des[i].terastallize) {
			if (terastallizeConsumed) return false; // Only one terastallize per battle
			terastallizeConsumed = true;
		}
		if (des[i].type === "switch") {
			if (switched.indexOf(des[i].pokeId) >= 0) return false; // Switch to the same pokemon
			switched.push(des[i].pokeId);
		} else if (des[i].type === "shift") {
			if (shiftConsumed) return false; // 2 shifts at the same time
			shiftConsumed = true;
		}
		if (des[i].type !== "pass") passed = false;
	}
	if (passed) return false; // You can't pass the turn
	return true;
}

function nextCombinationDecision(array, i, tables, solutions) {
	if (i >= array.length) {
		//validate combinational decision
		if (!validateDecision(array)) return;
		//add it
		solutions.push(array.slice());
		return;
	}
	for (let j = 0; j < tables[i].length; j++) {
		array[i] = tables[i][j];
		nextCombinationDecision(array, i + 1, tables, solutions);
	}
}

function cartesianProduct(tables) {
	let array = [];
	let comb = [];
	for (let i = 0; i < tables.length; i++) array.push(null);
	nextCombinationDecision(array, 0, tables, comb);
	return comb;
}

function pushMoveChoices(table, moveId, target, moveName, opts) {
	const zmove = !!opts.zmove;
	const dmax = opts.dmax || false;
	if (opts.mega) table.push(new MoveDecision(moveId, target, true, moveName, zmove, false, dmax, false));
	if (opts.megax) table.push(new MoveDecision(moveId, target, false, moveName, zmove, false, dmax, false, true, false));
	if (opts.megay) table.push(new MoveDecision(moveId, target, false, moveName, zmove, false, dmax, false, false, true));
	if (opts.ultra) table.push(new MoveDecision(moveId, target, false, moveName, zmove, true, dmax, false));
	if (opts.terastallize) table.push(new MoveDecision(moveId, target, false, moveName, zmove, false, false, true));
	table.push(new MoveDecision(moveId, target, false, moveName, zmove, false, dmax, false));
}

exports.getDecisions = function (battle) {
	let res = [];
	let req = battle.request;
	if (!req) return null;
	if (req.wait) return null; // Nothing to do
	if (req.teamPreview) {
		/* Team required */
		let n = 1;
		if (battle.gametype === 'doubles') n = 2;
		else if (battle.gametype === 'triples') n = 3;
		const maxChosenTeamSize = req.maxChosenTeamSize || (battle.teamPreview > 1 ? battle.teamPreview : 0);
		if (maxChosenTeamSize > 0 && req.side && req.side.pokemon) {
			const targetSize = Math.min(maxChosenTeamSize, req.side.pokemon.length);
			let perms = 1;
			for (let k = 0; k < targetSize; k++) {
				perms *= (req.side.pokemon.length - k);
			}
			if (perms <= 1000) {
				n = targetSize;
			}
		}
		let comb = generateTeamCombinations(req.side.pokemon.length, n);
		for (let i = 0; i < comb.length; i++) {
			res.push([new TeamDecision(comb[i])]);
		}
	} else if (req.forceSwitch) {
		let fw = req.forceSwitch;
		let tables = [];
		let toSw, canSw;
		toSw = 0;
		const isReviving = req.side.pokemon.filter(p => p.reviving).length > 0;
		for (let i = 0; i < fw.length; i++) if (fw[i]) toSw++;
		for (let i = 0; i < fw.length; i++) {
			tables.push([]);
			if (!fw[i]) {
				tables[i].push(new PassDecision());
			} else {
				canSw = 0;
				for (let k = 0; k < req.side.pokemon.length; k++) {
					if (req.side.pokemon[k].active) continue; // Active

					if (isReviving) {
						if (req.side.pokemon[k].condition !== "0 fnt") continue; // Alive
					} else {
						if (req.side.pokemon[k].condition === "0 fnt") continue; // Fainted
					}

					canSw++;
					tables[i].push(new SwitchDecision(k, req.side.pokemon[k].ident));
				}
				if (canSw < toSw) {
					tables[i].push(new PassDecision());
				}
			}
		}
		res = cartesianProduct(tables);
	} else if (req.active) {
		let tables = [];
		for (let i = 0; i < req.active.length; i++) {
			tables.push([]);
			if (req.side.pokemon[i].condition === "0 fnt" || req.side.pokemon[i].commanding) {
				//fainted or commanding, pass
				tables[i].push(new PassDecision());
				continue;
			}
			let active = req.active[i];
			let auxHasTarget;
			//moves
			for (let j = 0; j < active.moves.length; j++) {
				if (active.moves[j].disabled || active.moves[j].pp === 0) continue; // No more moves
				let target = active.moves[j].target;
				let dmax = false;
				if (battle.self && battle.self.active) {
					if (battle.gametype in { 'freeforall': 1, 'multi': 1 }) {
						let anyNot = findAnyNotNull(battle.self.active);
						if (anyNot && anyNot.volatiles && anyNot.volatiles.dynamax) {
							continue;
						}
					} else {
						if (battle.self.active[i] && battle.self.active[i].volatiles && battle.self.active[i].volatiles.dynamax) {
							continue;
						}
					}
				}
				let megaFlags = getMegaFlags(active, req.side.pokemon[i]);
				let moveOpts = {
					mega: megaFlags.mega,
					megax: megaFlags.megax,
					megay: megaFlags.megay,
					ultra: !!active.canUltraBurst,
					terastallize: !!active.canTerastallize,
					dmax: dmax,
				};
				if (!target) {
					// No need to set the target
					pushMoveChoices(tables[i], j, null, active.moves[j].move, moveOpts);
				} else if (battle.gametype in { 'freeforall': 1, 'multi': 1 }) {
					if (target in { 'any': 1, 'normal': 1, 'adjacentFoe': 1 }) {
						const inFront = getFrontPlayers(battle);
						for (let foe of inFront) {
							auxHasTarget = false;
							for (let tar = 0; tar < foe.active.length; tar++) {
								if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
								if (target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
								auxHasTarget = true;
							}
							for (let tar = 0; tar < foe.active.length; tar++) {
								if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
								if (target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
								pushMoveChoices(tables[i], j, tar, active.moves[j].move, moveOpts);
							}
						}
						const adjacent = getAdjacentPlayer(battle);
						if (adjacent && (battle.gametype !== 'multi' || target !== 'adjacentFoe')) {
							for (let tar = 0; tar < adjacent.active.length; tar++) {
								if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
								if (target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
								pushMoveChoices(tables[i], j, (-1) * (tar + 1), active.moves[j].move, moveOpts);
							}
						}
					} else if (target in { 'adjacentAlly': 1 }) {
						if (battle.gametype in { 'freeforall': 1 }) {
							// Allies are also foes
							const inFront = getFrontPlayers(battle);
							for (let foe of inFront) {
								auxHasTarget = false;
								for (let tar = 0; tar < foe.active.length; tar++) {
									if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
									if (target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
									auxHasTarget = true;
								}
								for (let tar = 0; tar < foe.active.length; tar++) {
									if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
									if (target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
									pushMoveChoices(tables[i], j, tar, active.moves[j].move, moveOpts);
								}
							}
						}
						const adjacent = getAdjacentPlayer(battle);
						if (adjacent) {
							for (let tar = 0; tar < adjacent.active.length; tar++) {
								if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
								if (target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
								pushMoveChoices(tables[i], j, (-1) * (tar + 1), active.moves[j].move, moveOpts);
							}
						}
					} else if (target in { 'adjacentAllyOrSelf': 1 }) {
						// Players in front
						if (battle.gametype in { 'freeforall': 1 }) {
							// Allies are also foes
							const inFront = getFrontPlayers(battle);
							for (let foe of inFront) {
								auxHasTarget = false;
								for (let tar = 0; tar < foe.active.length; tar++) {
									if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
									if (target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
									auxHasTarget = true;
								}
								for (let tar = 0; tar < foe.active.length; tar++) {
									if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
									if (target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
									pushMoveChoices(tables[i], j, tar, active.moves[j].move, moveOpts);
								}
							}
						}
						// Adjacent
						const adjacent = getAdjacentPlayer(battle);
						if (adjacent) {
							for (let tar = 0; tar < adjacent.active.length; tar++) {
								if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
								if (target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
								pushMoveChoices(tables[i], j, (-1) * (tar + 1), active.moves[j].move, moveOpts);
							}
						}
						// Self
						for (let tar = 0; tar < battle.self.active.length; tar++) {
							if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
							if (Math.abs(tar - i) > 1) continue; // Target too far
							pushMoveChoices(tables[i], j, (-1) * (tar + 1), active.moves[j].move, moveOpts);
						}
					} else {
						// No need to set the target
						pushMoveChoices(tables[i], j, null, active.moves[j].move, moveOpts);
					}
				} else if (target in { 'any': 1, 'normal': 1, 'adjacentFoe': 1 }) {
					auxHasTarget = false;
					for (let tar = 0; tar < battle.foe.active.length; tar++) {
						if (!battle.foe.active[tar] || battle.foe.active[tar].fainted) continue; // Target not found
						if (target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
						auxHasTarget = true;
					}
					for (let tar = 0; tar < battle.foe.active.length; tar++) {
						if (auxHasTarget && (!battle.foe.active[tar] || battle.foe.active[tar].fainted)) continue; // Target not found
						if (target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
						pushMoveChoices(tables[i], j, tar, active.moves[j].move, moveOpts);
					}
					if (target !== 'adjacentFoe') {
						for (let tar = 0; tar < battle.self.active.length; tar++) {
							if (tar === i) continue; // Not self target allowed
							if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
							if (target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
							pushMoveChoices(tables[i], j, (-1) * (tar + 1), active.moves[j].move, moveOpts);
						}
					}
				} else if (target in { 'adjacentAlly': 1 }) {
					let auxHasAllies = false;
					for (let tar = 0; tar < battle.self.active.length; tar++) {
						if (tar === i) continue; // Not self target allowed
						if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
						if (Math.abs(tar - i) > 1) continue; // Target too far
						auxHasAllies = true;
					}
					for (let tar = 0; tar < battle.self.active.length; tar++) {
						if (tar === i) continue; // Not self target allowed
						if (auxHasAllies && (!battle.self.active[tar] || battle.self.active[tar].fainted)) continue; // Target not found
						if (Math.abs(tar - i) > 1) continue; // Target too far
						pushMoveChoices(tables[i], j, (-1) * (tar + 1), active.moves[j].move, moveOpts);
					}
				} else if (target in { 'adjacentAllyOrSelf': 1 }) {
					for (let tar = 0; tar < battle.self.active.length; tar++) {
						if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
						if (Math.abs(tar - i) > 1) continue; // Target too far
						pushMoveChoices(tables[i], j, (-1) * (tar + 1), active.moves[j].move, moveOpts);
					}
				} else {
					// No need to set the target
					pushMoveChoices(tables[i], j, null, active.moves[j].move, moveOpts);
				}
			}
			//z-moves -----------------------------------------------------------------------------------
			let zMove = active.canZMove || (req.side.pokemon[i] ? req.side.pokemon[i].canZMove : false);
			if (zMove && zMove.length) {
				for (let j = 0; j < zMove.length; j++) {
					let z = zMove[j] ? zMove[j].move : "";
					if (!z) continue;
					if (!active.moves[j]) continue;
					let zData = zMove[j];
					if (active.moves[j].pp === 0) continue; // No more moves
					let megaFlags = getMegaFlags(active, req.side.pokemon[i]);
					let zOpts = {
						mega: megaFlags.mega,
						megax: megaFlags.megax,
						megay: megaFlags.megay,
						ultra: !!active.canUltraBurst,
						zmove: true,
					};
					if (!zData.target) {
						// No need to set the target
						pushMoveChoices(tables[i], j, null, z, zOpts);
					} else if (battle.gametype in { 'freeforall': 1, 'multi': 1 }) {
						if (zData.target in { 'any': 1, 'normal': 1, 'adjacentFoe': 1 }) {
							// Players in front
							const inFront = getFrontPlayers(battle);
							for (let foe of inFront) {
								auxHasTarget = false;
								for (let tar = 0; tar < foe.active.length; tar++) {
									if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
									auxHasTarget = true;
								}
								for (let tar = 0; tar < foe.active.length; tar++) {
									if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
									pushMoveChoices(tables[i], j, tar, z, zOpts);
								}
							}
							// Adjacent
							const adjacent = getAdjacentPlayer(battle);
							if (adjacent && (battle.gametype !== 'multi' || zData.target !== 'adjacentFoe')) {
								for (let tar = 0; tar < adjacent.active.length; tar++) {
									if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
									pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, zOpts);
								}
							}
						} else if (zData.target in { 'adjacentAlly': 1 }) {
							// Players in front
							if (battle.gametype in { 'freeforall': 1 }) {
								const inFront = getFrontPlayers(battle);
								for (let foe of inFront) {
									auxHasTarget = false;
									for (let tar = 0; tar < foe.active.length; tar++) {
										if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
										if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
										auxHasTarget = true;
									}
									for (let tar = 0; tar < foe.active.length; tar++) {
										if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
										if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
										pushMoveChoices(tables[i], j, tar, z, zOpts);
									}
								}
							}
							// Adjacent
							const adjacent = getAdjacentPlayer(battle);
							if (adjacent) {
								for (let tar = 0; tar < adjacent.active.length; tar++) {
									if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
									pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, zOpts);
								}
							}
						} else if (zData.target in { 'adjacentAllyOrSelf': 1 }) {
							// Players in front
							if (battle.gametype in { 'freeforall': 1 }) {
								const inFront = getFrontPlayers(battle);
								for (let foe of inFront) {
									auxHasTarget = false;
									for (let tar = 0; tar < foe.active.length; tar++) {
										if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
										if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
										auxHasTarget = true;
									}
									for (let tar = 0; tar < foe.active.length; tar++) {
										if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
										if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
										pushMoveChoices(tables[i], j, tar, z, zOpts);
									}
								}
							}
							// Adjacent
							const adjacent = getAdjacentPlayer(battle);
							if (adjacent) {
								for (let tar = 0; tar < adjacent.active.length; tar++) {
									if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
									pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, zOpts);
								}
							}
							// Self
							for (let tar = 0; tar < battle.self.active.length; tar++) {
								if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
								if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
								pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, zOpts);
							}
						} else {
							// No need to set the target
							pushMoveChoices(tables[i], j, null, z, zOpts);
						}
					} else if (zData.target in { 'any': 1, 'normal': 1, 'adjacentFoe': 1 }) {
						auxHasTarget = false;
						for (let tar = 0; tar < battle.foe.active.length; tar++) {
							if (!battle.foe.active[tar] || battle.foe.active[tar].fainted) continue; // Target not found
							if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
							auxHasTarget = true;
						}
						for (let tar = 0; tar < battle.foe.active.length; tar++) {
							if (auxHasTarget && (!battle.foe.active[tar] || battle.foe.active[tar].fainted)) continue; // Target not found
							if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
							pushMoveChoices(tables[i], j, tar, z, zOpts);
						}
						if (zData.target !== 'adjacentFoe') {
							for (let tar = 0; tar < battle.self.active.length; tar++) {
								if (tar === i) continue; // Not self target allowed
								if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
								if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
								pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, zOpts);
							}
						}
					} else if (zData.target in { 'adjacentAlly': 1 }) {
						let auxHasAllies = false;
						for (let tar = 0; tar < battle.self.active.length; tar++) {
							if (tar === i) continue; // Not self target allowed
							if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
							if (Math.abs(tar - i) > 1) continue; // Target too far
							auxHasAllies = true;
						}
						for (let tar = 0; tar < battle.self.active.length; tar++) {
							if (tar === i) continue; // Not self target allowed
							if (auxHasAllies && (!battle.self.active[tar] || battle.self.active[tar].fainted)) continue; // Target not found
							if (Math.abs(tar - i) > 1) continue; // Target too far
							pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, zOpts);
						}
					} else {
						// No need to set the target
						pushMoveChoices(tables[i], j, null, z, zOpts);
					}
				}
			}
			//dynamax -----------------------------------------------------------------------------------
			let maxMoves = active.maxMoves ? active.maxMoves.maxMoves : null;
			if (maxMoves && maxMoves.length) {
				for (let j = 0; j < maxMoves.length; j++) {
					let z = maxMoves[j] ? maxMoves[j].move : "";
					if (!z) continue;
					if (!active.moves[j]) continue;
					let zData = maxMoves[j];
					if (active.moves[j].disabled || active.moves[j].pp === 0) continue; // No more moves
					let megaFlags = getMegaFlags(active, req.side.pokemon[i]);
					let dmax = true;
					if (battle.self && battle.self.active) {
						if (battle.gametype in { 'freeforall': 1, 'multi': 1 }) {
							let anyNot = findAnyNotNull(battle.self.active);
							if (anyNot && anyNot.volatiles && anyNot.volatiles.dynamax) {
								dmax = 'still'; // Already Dynamaxed
							}
						} else {
							if (battle.self.active[i] && battle.self.active[i].volatiles && battle.self.active[i].volatiles.dynamax) {
								dmax = 'still'; // Already Dynamaxed
							}
						}
					}
					let maxOpts = {
						mega: megaFlags.mega,
						megax: megaFlags.megax,
						megay: megaFlags.megay,
						ultra: !!active.canUltraBurst,
						dmax: dmax,
					};
					if (!zData.target) {
						// No need to set the target
						pushMoveChoices(tables[i], j, null, z, maxOpts);
					} else if (battle.gametype in { 'freeforall': 1, 'multi': 1 }) {
						if (zData.target in { 'any': 1, 'normal': 1, 'adjacentFoe': 1 }) {
							// Players in front
							const inFront = getFrontPlayers(battle);
							for (let foe of inFront) {
								auxHasTarget = false;
								for (let tar = 0; tar < foe.active.length; tar++) {
									if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
									auxHasTarget = true;
								}
								for (let tar = 0; tar < foe.active.length; tar++) {
									if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
									pushMoveChoices(tables[i], j, tar, z, maxOpts);
								}
							}
							// Adjacent
							const adjacent = getAdjacentPlayer(battle);
							if (adjacent && (battle.gametype !== "multi" || zData.target !== 'adjacentFoe')) {
								for (let tar = 0; tar < adjacent.active.length; tar++) {
									if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
									pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, maxOpts);
								}
							}
						} else if (zData.target in { 'adjacentAlly': 1 }) {
							// Players in front
							if (battle.gametype in { 'freeforall': 1 }) {
								const inFront = getFrontPlayers(battle);
								for (let foe of inFront) {
									auxHasTarget = false;
									for (let tar = 0; tar < foe.active.length; tar++) {
										if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
										if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
										auxHasTarget = true;
									}
									for (let tar = 0; tar < foe.active.length; tar++) {
										if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
										if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
										pushMoveChoices(tables[i], j, tar, z, maxOpts);
									}
								}
							}
							// Adjacent
							const adjacent = getAdjacentPlayer(battle);
							if (adjacent) {
								for (let tar = 0; tar < adjacent.active.length; tar++) {
									if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
									pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, maxOpts);
								}
							}
						} else if (zData.target in { 'adjacentAllyOrSelf': 1 }) {
							// Players in front
							if (battle.gametype in { 'freeforall': 1 }) {
								const inFront = getFrontPlayers(battle);
								for (let foe of inFront) {
									auxHasTarget = false;
									for (let tar = 0; tar < foe.active.length; tar++) {
										if (!foe.active[tar] || foe.active[tar].fainted) continue; // Target not found
										if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
										auxHasTarget = true;
									}
									for (let tar = 0; tar < foe.active.length; tar++) {
										if (auxHasTarget && (!foe.active[tar] || foe.active[tar].fainted)) continue; // Target not found
										if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
										pushMoveChoices(tables[i], j, tar, z, maxOpts);
									}
								}
							}
							// Adjacent
							const adjacent = getAdjacentPlayer(battle);
							if (adjacent) {
								for (let tar = 0; tar < adjacent.active.length; tar++) {
									if (!adjacent.active[tar] || adjacent.active[tar].fainted) continue; // Target not found
									if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
									pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, maxOpts);
								}
							}
							// Self
							for (let tar = 0; tar < battle.self.active.length; tar++) {
								if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
								if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
								pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, maxOpts);
							}
						} else {
							// No need to set the target
							pushMoveChoices(tables[i], j, null, z, maxOpts);
						}
					} else if (zData.target in { 'any': 1, 'normal': 1, 'adjacentFoe': 1 }) {
						auxHasTarget = false;
						for (let tar = 0; tar < battle.foe.active.length; tar++) {
							if (!battle.foe.active[tar] || battle.foe.active[tar].fainted) continue; // Target not found
							if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
							auxHasTarget = true;
						}
						for (let tar = 0; tar < battle.foe.active.length; tar++) {
							if (auxHasTarget && (!battle.foe.active[tar] || battle.foe.active[tar].fainted)) continue; // Target not found
							if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && isTooFar(battle, tar, i)) continue; // Target too far
							pushMoveChoices(tables[i], j, tar, z, maxOpts);
						}
						if (zData.target !== "adjacentFoe") {
							for (let tar = 0; tar < battle.self.active.length; tar++) {
								if (tar === i) continue; // Not self target allowed
								if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
								if (zData.target in { 'normal': 1, 'adjacentFoe': 1 } && Math.abs(tar - i) > 1) continue; // Target too far
								pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, maxOpts);
							}
						}
					} else if (zData.target in { 'adjacentAlly': 1 }) {
						let auxHasAllies = false;
						for (let tar = 0; tar < battle.self.active.length; tar++) {
							if (tar === i) continue; // Not self target allowed
							if (!battle.self.active[tar] || battle.self.active[tar].fainted) continue; // Target not found
							if (Math.abs(tar - i) > 1) continue; // Target too far
							auxHasAllies = true;
						}
						for (let tar = 0; tar < battle.self.active.length; tar++) {
							if (tar === i) continue; // Not self target allowed
							if (auxHasAllies && (!battle.self.active[tar] || battle.self.active[tar].fainted)) continue; // Target not found
							if (Math.abs(tar - i) > 1) continue; // Target too far
							pushMoveChoices(tables[i], j, (-1) * (tar + 1), z, maxOpts);
						}
					} else {
						// No need to set the target
						pushMoveChoices(tables[i], j, null, z, maxOpts);
					}
				}
			}
			//switchs
			if (!active.trapped) {
				for (let k = 0; k < req.side.pokemon.length; k++) {
					if (req.side.pokemon[k].condition === "0 fnt") continue; // Fainted
					if (req.side.pokemon[k].active) continue; // Active
					tables[i].push(new SwitchDecision(k, req.side.pokemon[k].ident));
				}
			}
			//shifts
			if (req.active.length === 3) {
				if ((i === 0 || i === 2)) tables[i].push(new ShiftDecision());
			}
		}
		res = cartesianProduct(tables);
	}
	return res;
};
