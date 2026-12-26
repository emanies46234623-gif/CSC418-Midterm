
const { before, after, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

// Create separate temporary storage for testing.
const TEST_DATA_DIR = fs.mkdtempSync(
    path.join(os.tmpdir(), 'submitly-tests-')
);

// Tell the application to use temporary storage.
process.env.DATA_DIR = TEST_DATA_DIR;

// Import the application after setting DATA_DIR.
const { server, getSubmissions } = require('./app');

let baseUrl;

// Start the server before tests.
before(async () => {

    await new Promise((resolve, reject) => {

        const onError = error => {
            server.off('listening', onListening);
            reject(error);
        };

        const onListening = () => {
            server.off('error', onError);

            baseUrl = `http://127.0.0.1:${server.address().port}`;

            resolve();
        };

        server.once('error', onError);
        server.once('listening', onListening);

        server.listen(0, '127.0.0.1');

    });

});

// Close server and delete temporary storage.
after(async () => {

    if (server.listening) {

        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });

    }

    fs.rmSync(TEST_DATA_DIR, {
        recursive: true,
        force: true
    });

});

// Helper function for submitting assignments.
async function submitAssignment(data) {

    return fetch(`${baseUrl}/submit`, {

        method: 'POST',

        headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
        },

        body: new URLSearchParams(data),

        redirect: 'manual'

    });

}


// TEST 1: Valid submission is saved and displayed.
test('Valid submission is saved and displayed', async () => {

    const response = await submitAssignment({

        name: 'Aisha Khan',

        registrationNumber: 'FA24-BSE-017',

        assignmentTitle: 'DevOps Assignment',

        submissionUrl: 'https://example.com/assignment'

    });

    assert.equal(response.status, 303);

    const records = getSubmissions();

    assert.equal(records.length, 1);

    assert.equal(records[0].name, 'Aisha Khan');

    assert.equal(records[0].registrationNumber, 'FA24-BSE-017');

    assert.equal(records[0].assignmentTitle, 'DevOps Assignment');

    const page = await fetch(`${baseUrl}/?submitted=1`);

    const html = await page.text();

    assert.equal(page.status, 200);

    assert.match(html, /Aisha Khan/);

    assert.match(html, /DevOps Assignment/);

});


// TEST 2: Missing registration number is rejected.
test('Missing registration number is rejected', async () => {

    const countBefore = getSubmissions().length;

    const response = await submitAssignment({

        name: 'Ali Ahmed',

        registrationNumber: '',

        assignmentTitle: 'Database Assignment',

        submissionUrl: 'https://example.com/database'

    });

    assert.equal(response.status, 400);

    const html = await response.text();

    assert.match(html, /Registration number is required/);

    assert.equal(getSubmissions().length, countBefore);

});


// TEST 3: Invalid URL is rejected and not saved.
test('Invalid submission URL is rejected and not saved', async () => {

    const countBefore = getSubmissions().length;

    const response = await submitAssignment({

        name: 'Sara Malik',

        registrationNumber: 'FA24-BSE-018',

        assignmentTitle: 'Networking Assignment',

        submissionUrl: 'not-a-valid-url'

    });

    assert.equal(response.status, 400);

    const html = await response.text();

    assert.match(html, /valid HTTP or HTTPS URL/);

    assert.equal(getSubmissions().length, countBefore);

});
