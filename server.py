from flask import Flask, request, jsonify
from email.message import EmailMessage
import smtplib
import os

app = Flask(__name__)

SMTP_HOST = os.environ.get('SMTP_HOST')
SMTP_PORT = int(os.environ.get('SMTP_PORT', 587))
SMTP_USER = os.environ.get('SMTP_USER')
SMTP_PASS = os.environ.get('SMTP_PASS')
EMAIL_FROM = os.environ.get('EMAIL_FROM', 'bait@example.com')


@app.route('/', methods=['GET'])
def index():
    return 'BAIT alert backend is running. POST JSON to /api/alert', 200


@app.route('/api/alert', methods=['POST'])
def alert():
    data = request.get_json(force=True, silent=True) or {}

    protected_name = data.get('protectedName')
    guardian_email = data.get('guardianEmail')
    url = data.get('url')
    reasons = data.get('reasons')
    fields_filled = data.get('fieldsFilled')
    fake_identity = data.get('fakeIdentity')

    if not guardian_email or not url or not reasons or not fake_identity:
        return jsonify({'error': 'Missing required fields'}), 400

    if not SMTP_HOST or not SMTP_USER or not SMTP_PASS:
        return jsonify({'error': 'SMTP configuration is required'}), 500

    message = EmailMessage()
    message['Subject'] = f'BAIT phishing alert for {protected_name or "your protected user"}'
    message['From'] = EMAIL_FROM
    message['To'] = guardian_email
    message.set_content(
        f"""BAIT detected a phishing page at {url}.

Reasons: {', '.join(reasons) if isinstance(reasons, list) else reasons}
Fields filled: {fields_filled}
Fake identity:
  Name: {fake_identity.get('name')}
  Email: {fake_identity.get('email')}
  Phone: {fake_identity.get('phone')}
  Card: {fake_identity.get('cardNumber')}
"""
    )

    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as smtp:
            smtp.starttls()
            smtp.login(SMTP_USER, SMTP_PASS)
            smtp.send_message(message)

        return jsonify({'success': True}), 200
    except Exception as exc:
        app.logger.exception('Failed to send alert email')
        return jsonify({'error': 'Failed to send email', 'details': str(exc)}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=int(os.environ.get('PORT', 3000)), debug=True)
