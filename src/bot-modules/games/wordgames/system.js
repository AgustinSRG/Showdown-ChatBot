/*
 * Anagrams / Hangman
 */

'use strict';

const Path = require('path');

exports.setup = function (App) {
	const WordGamesSystem = Object.create(null);

	const db = WordGamesSystem.db = App.dam.getDataBase('word-games.json');
	const data = WordGamesSystem.data = db.data;

	WordGamesSystem.getRandomWord = function (groups) {
		const selected = groups && groups.length ? groups.filter(group => data[group]) : Object.keys(data);
		let elements = 0;
		for (let i of selected) {
			elements += data[i].length;
		}
		let chosen = Math.floor(Math.random() * elements);
		let last = selected[0];
		for (let i of selected) {
			if (chosen < data[i].length) {
				return {word: data[i][chosen], clue: i};
			}
			chosen -= data[i].length;
			last = i;
		}
		//should never happen
		return {word: data[last][0], clue: last};
	};

	WordGamesSystem.isDataEmpty = function (groups) {
		return !(groups && groups.length ? groups.some(group => data[group] && data[group].length) : Object.keys(data).some(group => data[group].length));
	};

	WordGamesSystem.anagrams = require(Path.resolve(__dirname, 'anagrams.js')).setup(App);
	WordGamesSystem.hangman = require(Path.resolve(__dirname, 'hangman.js')).setup(App);

	return WordGamesSystem;
};
