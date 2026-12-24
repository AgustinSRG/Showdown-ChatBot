/**
 * Server Handler: Quotes and Jokes
 */

'use strict';

const Path = require('path');
const Text = Tools('text');
const check = Tools('check');
const SubMenu = Tools('submenu');
const Template = Tools('html-template');

const quotesTemplate = new Template(Path.resolve(__dirname, 'template-quotes.html'));
const jokesTemplate = new Template(Path.resolve(__dirname, 'template-jokes.html'));
const listTemplate = new Template(Path.resolve(__dirname, 'template-list.html'));

exports.setup = function (App) {
	/* Permissions */
	App.server.setPermission('quotejoke', 'Permission for managing the quotes and jokes database');

	/* Menu Options */
	App.server.setMenuOption('quotejoke', 'Quotes&nbsp;&amp;&nbsp;Jokes', '/quotejoke/', 'quotejoke', -1);

	/* Handlers */
	App.server.setHandler('quotejoke', (context, parts) => {
		if (parts[0] && parts[0].split('?')[0] === 'listquotes') {
			return serveQuotesList(context);
		} else if (parts[0] && parts[0].split('?')[0] === 'listjokes') {
			return serveJokesList(context);
		}

		if (!context.user || !context.user.can('quotejoke')) {
			context.endWith403();
			return;
		}

		let submenu = new SubMenu("Quotes and Jokes", parts, context, [
			{id: 'quotes', title: 'Quotes', url: '/quotejoke/quotes/', handler: quotesHandler},
			{id: 'jokes', title: 'Jokes', url: '/quotejoke/jokes/', handler: jokesHandler},
		], 'quotes');

		return submenu.run();
	});

	function quotesHandler(context, html) {
		let ok = null, error = null;
		let room = Text.toId((context.post && context.post.room) || (context.query && context.query.room) || 'lobby');
		if (!room) room = 'lobby';
		const roomQuotes = App.modules.quote.system.getQuotes(room);
		if (context.post.add) {
			let quote = (context.post.content || "").trim();
			try {
				check(quote, "Quote cannot be blank.");
				check(quote.length <= 300, "Quote cannot be longer than 300 characters");
			} catch (err) {
				error = err.message;
			}
			if (!error) {
				if (App.modules.quote.system.getQuoteId(quote, room) === -1) {
					App.modules.quote.system.addQuote(quote, room);
					App.modules.quote.system.save();
					App.logServerAction(context.user.id, "Added quote: " + quote);
					ok = "Quote added to the database";
				} else {
					error = "Quote already exists";
				}
			}
		} else if (context.post.remove) {
			let id = parseInt(context.post.id);
			if (roomQuotes[id]) {
				App.modules.quote.system.removeQuote(id, room);
				App.modules.quote.system.save();
				App.logServerAction(context.user.id, "Removed quote: " + id);
				ok = "Quote removed from the database";
			} else {
				error = "Quote not found.";
			}
		}

		let htmlVars = Object.create(null);

		htmlVars.quotes = '';
		let quotes = roomQuotes;
		let serial = 0;
		for (let id in quotes) {
			serial++;
			htmlVars.quotes += '<tr><td>' + serial + '</td><td style=\"word-wrap: break-word;\">' + Text.escapeHTML(quotes[id]) + '</td>';
			htmlVars.quotes += ' <td><div align="center"><form style="display:inline;" method="post" action="">' +
			'<input type="hidden" name="room" value="' + Text.escapeHTML(room) + '" /><input type="hidden" name="id" value="' + Text.escapeHTML(id) + '" /><input type="submit" name="remove" value="Remove" /></form></div></td></tr>';
		}

		htmlVars.room = Text.escapeHTML(room);
		htmlVars.rooms = Object.keys(App.modules.quote.system.roomQuotes).filter(r => Object.keys(App.modules.quote.system.roomQuotes[r] || {}).length).sort().map(r => '<a href=\"?room=' + encodeURIComponent(r) + '\">' + Text.escapeHTML(r) + '</a>').join(' | ');
		htmlVars.request_result = (ok ? 'ok-msg' : (error ? 'error-msg' : ''));
		htmlVars.request_msg = (ok ? ok : (error || ""));

		html += quotesTemplate.make(htmlVars);
		context.endWithWebPage(html, {title: "Quotes - Showdown ChatBot"});
	}

	function jokesHandler(context, html) {
		let ok = null, error = null;
		if (context.post.add) {
			let joke = (context.post.content || "").trim();
			try {
				check(joke, "Joke cannot be blank.");
				check(joke.length <= 300, "Joke cannot be longer than 300 characters");
			} catch (err) {
				error = err.message;
			}
			if (!error) {
				if (App.modules.quote.system.getJokeId(joke) === -1) {
					App.modules.quote.system.addJoke(joke);
					App.modules.quote.system.save();
					App.logServerAction(context.user.id, "Added joke: " + joke);
					ok = "Joke added to the database";
				} else {
					error = "Joke already exists";
				}
			}
		} else if (context.post.remove) {
			let id = parseInt(context.post.id);
			if (App.modules.quote.system.jokes[id]) {
				App.modules.quote.system.removeJoke(id);
				App.modules.quote.system.save();
				App.logServerAction(context.user.id, "Removed joke: " + id);
				ok = "Joke removed from the database";
			} else {
				error = "Joke not found.";
			}
		}

		let htmlVars = Object.create(null);

		htmlVars.jokes = '';
		let jokes = App.modules.quote.system.jokes;
		for (let id in jokes) {
			htmlVars.jokes += '<tr><td style="word-wrap: break-word;">' + Text.escapeHTML(jokes[id]) + '</td>';
			htmlVars.jokes += ' <td><div align="center"><form style="display:inline;" method="post" action="">' +
			'<input type="hidden" name="room" value="' + Text.escapeHTML(room) + '" /><input type="hidden" name="id" value="' + Text.escapeHTML(id) + '" /><input type="submit" name="remove" value="Remove" /></form></div></td></tr>';
		}

		htmlVars.request_result = (ok ? 'ok-msg' : (error ? 'error-msg' : ''));
		htmlVars.request_msg = (ok ? ok : (error || ""));

		html += jokesTemplate.make(htmlVars);
		context.endWithWebPage(html, {title: "Jokes - Showdown ChatBot"});
	}

	function serveQuotesList(context) {
		let html = '';
		let room = Text.toId((context.query && context.query.room) || 'lobby');
		let quotes = App.modules.quote.system.getQuotes(room);
		for (let id of Object.keys(quotes).sort((a, b) => Number(a) - Number(b))) {
			html += '<li style="word-wrap: break-word; padding: 5px;">' + Text.escapeHTML(quotes[id]) + '</li>';
		}
		if (!html) {
			html = "<i>(empty)</i>";
		}
		context.endWithHtml(
			listTemplate.make({
				title: "List of Quotes - " + Text.escapeHTML(room),
				list: html,
			})
		);
	}

	function serveJokesList(context) {
		let html = '';
		let jokes = App.modules.quote.system.jokes;
		for (let id in jokes) {
			html += '<li style="word-wrap: break-word; padding: 5px;">' + Text.escapeHTML(jokes[id]) + '</li>';
		}
		if (!html) {
			html = "<i>(empty)</i>";
		}
		context.endWithHtml(
			listTemplate.make({
				title: "List of Jokes",
				list: html,
			})
		);
	}
};
