
pipeline {
    agent {
        label 'docker-agent'
    }

    options {
        timestamps()
        skipDefaultCheckout(true)
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Check Docker') {
            steps {
                echo 'Checking Docker installation...'
                sh 'docker --version'

                echo 'Checking Docker Compose installation...'
                sh 'docker compose version'
            }
        }

    }
}
