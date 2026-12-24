/**
 * Bot Module: Quotes & Jokes
 */

'use strict';

class QuoteMod {
	constructor(App) {
		this.db = App.dam.getDataBase('quote-joke.json');
		this.data = this.db.data;
		if (Object.prototype.hasOwnProperty.call(this.data, 'quotes')) {
			delete this.data.quotes; // Remove the obsolete global quote pool.
			this.db.write();
		}
		if (!this.data.jokes) {
			this.data.jokes = Object.create(null);
		}
		if (!this.data.roomQuotes) this.data.roomQuotes = Object.create(null);
		// Room-scoped quotes replace the old global quote pool.
		this.roomQuotes = this.data.roomQuotes;
		this.quotes = Object.create(null);
		this.jokes = this.data.jokes;
	}

	save() {
		this.db.write();
	}

	getQuotes(room) {
		room = String(room || '').toLowerCase();
		if (!this.roomQuotes[room]) this.roomQuotes[room] = Object.create(null);
		return this.roomQuotes[room];
	}

	getRandomQuote(room) {
		let quotes = this.getQuotes(room);
		let data = Object.keys(quotes);
		if (!data.length) return null;
		return quotes[data[Math.floor(Math.random() * data.length)]];
	}

	searchQuote(words, room) {
		const roomQuotes = this.getQuotes(room);
		words = words.toLowerCase();
		let quotes = [];
		for (let q in roomQuotes) {
			if (roomQuotes[q].toLowerCase().indexOf(words) >= 0) {
				quotes.push(roomQuotes[q]);
			}
		}
		if (!quotes.length) return null;
		return quotes[Math.floor(Math.random() * quotes.length)];
	}

	addQuote(text, room) {
		const quotes = this.getQuotes(room);
		let num = 0;
		while (Object.prototype.hasOwnProperty.call(quotes, num)) num++;
		quotes[num] = text;
	}

	getQuoteId(text, room) {
		const quotes = this.getQuotes(room);
		text = (text || "").toLowerCase().trim();
		for (let i in quotes) {
			let quote = quotes[i].toLowerCase();
			if (quote === text) {
				return i;
			}
		}
		return -1;
	}

	removeQuote(id, room) {
		delete this.getQuotes(room)[id];
	}

	getRandomJoke() {
		let data = Object.keys(this.jokes);
		if (!data.length) return null;
		return this.jokes[data[Math.floor(Math.random() * data.length)]];
	}

	searchJoke(words) {
		words = words.toLowerCase();
		let jokes = [];
		for (let j in this.jokes) {
			if (this.jokes[j].toLowerCase().indexOf(words) >= 0) {
				jokes.push(this.jokes[j]);
			}
		}
		if (!jokes.length) return null;
		return jokes[Math.floor(Math.random() * jokes.length)];
	}

	addJoke(text) {
		let num = 0;
		while (this.jokes[num]) {
			num++;
		}
		this.jokes[num] = text;
	}

	getJokeId(text) {
		text = (text || "").toLowerCase().trim();
		for (let i in this.jokes) {
			let joke = this.jokes[i].toLowerCase();
			if (joke === text) {
				return i;
			}
		}
		return -1;
	}

	removeJoke(id) {
		delete this.jokes[id];
	}
}

exports.setup = function (App) {
	return new QuoteMod(App);
};
