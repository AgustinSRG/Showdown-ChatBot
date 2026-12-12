'use strict';

const NodeTest = require('node:test');
const describe = NodeTest.describe;
const it = NodeTest.it;
const assert = require('node:assert/strict');
const Path = require('path');

const ToolsMgr = require(Path.resolve(__dirname, '..', 'src', 'tools.js'));
ToolsMgr.setPath(Path.resolve(__dirname, '..', 'src', 'tools'));
ToolsMgr.makeGlobal();

const DecisionMaker = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'decision.js'));
const BattleSetup = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle.js'));
const BattleDataSetup = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'battle-data.js'));
const SinglesEffSetup = require(Path.resolve(__dirname, '..', 'src', 'bot-modules', 'battle', 'battle-ai', 'modules', 'singles-eff.js'));

function createMockApp(sentMessages) {
	return {
		config: { debug: false, modules: { battle: {} } },
		bot: {
			getBotNick: () => ' TestBot',
			sendTo: (id, msg) => sentMessages.push({ id: id, msg: msg }),
		},
		data: {
			getPokedex: () => ({
				charizard: {
					num: 6,
					name: 'Charizard',
					types: ['Fire', 'Flying'],
					baseStats: { hp: 78, atk: 84, def: 78, spa: 109, spd: 85, spe: 100 },
					abilities: { 0: 'Blaze' },
				},
				charizardmegax: {
					num: 6,
					name: 'Charizard-Mega-X',
					baseSpecies: 'Charizard',
					types: ['Fire', 'Dragon'],
					baseStats: { hp: 78, atk: 130, def: 111, spa: 130, spd: 85, spe: 100 },
					abilities: { 0: 'Tough Claws' },
				},
				charizardmegay: {
					num: 6,
					name: 'Charizard-Mega-Y',
					baseSpecies: 'Charizard',
					types: ['Fire', 'Flying'],
					baseStats: { hp: 78, atk: 104, def: 78, spa: 159, spd: 115, spe: 100 },
					abilities: { 0: 'Drought' },
				},
				pikachu: {
					num: 25,
					name: 'Pikachu',
					types: ['Electric'],
					baseStats: { hp: 35, atk: 55, def: 40, spa: 50, spd: 50, spe: 90 },
					abilities: { 0: 'Static' },
				},
			}),
			getMoves: () => ({
				flareblitz: { num: 394, name: 'Flare Blitz', basePower: 120, accuracy: 100, category: 'Physical', type: 'Fire', target: 'normal' },
				tackle: { num: 33, name: 'Tackle', basePower: 40, accuracy: 100, category: 'Physical', type: 'Normal', target: 'normal' },
			}),
			getAbilities: () => ({
				toughclaws: { name: 'Tough Claws' },
				blaze: { name: 'Blaze' },
				static: { name: 'Static' },
			}),
			getItems: () => ({
				charizarditex: { id: 'charizarditex', name: 'Charizardite X', megaStone: { Charizard: 'Charizard-Mega-X' } },
				charizarditey: { id: 'charizarditey', name: 'Charizardite Y', megaStone: { Charizard: 'Charizard-Mega-Y' } },
			}),
		},
		log: () => {},
		reportCrash: () => {},
	};
}

describe('Mega Evolution X and Y support', () => {
	it('generates megax and megay MoveDecisions and forbids two mega evolutions in one turn', () => {
		const battle = {
			gametype: 'doubles',
			request: {
				active: [
					{
						canMegaEvoX: true,
						moves: [{ move: 'Flare Blitz', id: 'flareblitz', pp: 15, maxpp: 24, target: 'normal', disabled: false }],
					},
					{
						canMegaEvoY: true,
						moves: [{ move: 'Tackle', id: 'tackle', pp: 35, maxpp: 56, target: 'normal', disabled: false }],
					},
				],
				side: {
					pokemon: [
						{ ident: 'p1: Charizard', details: 'Charizard, L50', condition: '150/150', active: true, stats: { atk: 100, def: 90, spa: 120, spd: 95, spe: 110 }, moves: ['flareblitz'] },
						{ ident: 'p1: Pikachu', details: 'Pikachu, L50', condition: '110/110', active: true, stats: { atk: 70, def: 50, spa: 60, spd: 60, spe: 100 }, moves: ['tackle'] },
					],
				},
			},
			self: { active: [{ volatiles: {} }, { volatiles: {} }] },
			foe: { active: [{ fainted: false }, { fainted: false }] },
		};

		const decisions = DecisionMaker.getDecisions(battle);
		const hasMegaX = decisions.some(pair => pair[0].megax === true && pair[1].megay === false);
		const hasMegaY = decisions.some(pair => pair[0].megax === false && pair[1].megay === true);
		const hasDoubleMega = decisions.some(pair => (pair[0].mega || pair[0].megax || pair[0].megay) && (pair[1].mega || pair[1].megax || pair[1].megay));

		assert.equal(hasMegaX, true);
		assert.equal(hasMegaY, true);
		assert.equal(hasDoubleMega, false);
	});

	it('serializes megax and megay in Battle.sendDecision and resolves Mega Stone X/Y in getCalcRequestPokemon', () => {
		const sent = [];
		const app = createMockApp(sent);
		const Battle = BattleSetup.setup(app, []);
		const battle = new Battle('battle-gen9championsou-1');
		battle.self = battle.players.p1;
		battle.rqid = 2;
		battle.request = {
			rqid: 2,
			active: [{ canMegaEvoX: true, moves: [{ move: 'Flare Blitz', id: 'flareblitz', pp: 15 }] }],
			side: {
				pokemon: [{
					ident: 'p1: Charizard',
					details: 'Charizard, L50',
					condition: '150/150',
					active: true,
					canMegaEvoX: true,
					item: 'charizarditex',
					ability: 'blaze',
					baseAbility: 'blaze',
					stats: { atk: 100, def: 90, spa: 120, spd: 95, spe: 110 },
					moves: ['flareblitz'],
				}],
			},
		};

		const calcPoke = battle.getCalcRequestPokemon(0, true);
		assert.equal(calcPoke.species, 'Charizard-Mega-X');

		battle.sendDecision([new DecisionMaker.MoveDecision(0, 0, false, 'Flare Blitz', false, false, false, false, true, false)]);
		battle.sendDecision([new DecisionMaker.MoveDecision(0, 0, false, 'Flare Blitz', false, false, false, false, false, true)]);

		assert.equal(sent[0].msg[0], '/choose move 1 megax 1|2');
		assert.equal(sent[1].msg[0], '/choose move 1 megay 1|2');
	});

	it('singles-eff AI chooses megax when canMegaEvoX is available', () => {
		const sent = [];
		const app = createMockApp(sent);
		const BattleData = BattleDataSetup.setup(app);
		const Battle = BattleSetup.setup(app, []);
		const aiMod = SinglesEffSetup.setup(BattleData);
		const battle = new Battle('battle-gen9championsou-2');
		battle.self = battle.players.p1;
		battle.foe = battle.players.p2;
		battle.players.p1.active = [new BattleData.Pokemon(BattleData.getPokemon('Charizard', 9), { name: 'Charizard', level: 50 })];
		battle.players.p2.active = [new BattleData.Pokemon(BattleData.getPokemon('Pikachu', 9), { name: 'Pikachu', level: 50 })];
		battle.request = {
			active: [{
				canMegaEvoX: true,
				moves: [{ move: 'Flare Blitz', id: 'flareblitz', pp: 15, target: 'normal', disabled: false }],
			}],
			side: {
				pokemon: [{
					ident: 'p1: Charizard',
					details: 'Charizard, L50',
					condition: '150/150',
					active: true,
					canMegaEvoX: true,
					item: 'charizarditex',
					ability: 'blaze',
					baseAbility: 'blaze',
					stats: { atk: 100, def: 90, spa: 120, spd: 95, spe: 110 },
					moves: ['flareblitz'],
				}],
			},
		};

		const decisions = DecisionMaker.getDecisions(battle);
		const chosen = aiMod.decide(battle, decisions);
		assert.equal(chosen[0].megax, true);
	});
});
