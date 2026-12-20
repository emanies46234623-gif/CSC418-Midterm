
pipeline {
    agent {
        label 'nodejs-agent'
    }

    tools {
        nodejs 'Node24'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Check Node.js') {
            steps {
                sh 'node --version'
                sh 'npm --version'
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm install --no-audit --no-fund'
            }
        }

        stage('Run Tests and Generate Report') {
            steps {
                sh 'node run-tests.js'
            }
        }
    }

    post {
        always {
            archiveArtifacts artifacts: 'test-report.json', allowEmptyArchive: true
        }
    }
}
