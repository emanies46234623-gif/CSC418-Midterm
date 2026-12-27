
pipeline {

    agent {
        label 'docker-agent'
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
    }

    environment {
        IMAGE_NAME = 'csc418-portal'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm

                sh 'rm -rf test-results'
            }
        }

        stage('Check Docker') {
            steps {
                sh 'docker --version'
                sh 'docker compose version'
            }
        }

        stage('Build') {
            steps {
                script {
                    def shortSha = sh(
                        script: 'git rev-parse --short=7 HEAD',
                        returnStdout: true
                    ).trim()

                    env.IMAGE_TAG =
                        "${env.BUILD_NUMBER}-${shortSha}"

                    env.DOCKER_TEST_CONTAINER =
                        "csc418-docker-test-${env.BUILD_NUMBER}"
                }

                sh '''
                    set -eu

                    echo "Building Docker image..."

                    docker build \
                        -t "$IMAGE_NAME:$IMAGE_TAG" .
                '''
            }
        }

        stage('Test with Docker') {
            steps {
                sh '''
                    set +e

                    docker rm -f "$DOCKER_TEST_CONTAINER" \
                        >/dev/null 2>&1

                    docker run \
                        --name "$DOCKER_TEST_CONTAINER" \
                        -e DATA_DIR=/tmp/test-data \
                        "$IMAGE_NAME:$IMAGE_TAG" \
                        node --test \
                        --test-reporter=junit \
                        --test-reporter-destination=/tmp/docker-junit.xml \
                        app.test.js

                    test_status=$?

                    set -e

                    mkdir -p test-results

                    docker cp \
                        "$DOCKER_TEST_CONTAINER:/tmp/docker-junit.xml" \
                        test-results/docker-junit.xml \
                        || echo "Could not copy JUnit report"

                    exit "$test_status"
                '''
            }

            post {
                always {
                    sh '''
                        docker rm -f "$DOCKER_TEST_CONTAINER" \
                            >/dev/null 2>&1 || true
                    '''
                }
            }
        }

        stage('Test with Compose') {
            steps {
                sh '''
                    IMAGE_TAG="$IMAGE_TAG" \
                    docker compose run --rm --no-deps test
                '''
            }
        }
        stage('Push to Docker Hub') {
            steps {
                withCredentials([
                    usernamePassword(
                        credentialsId: 'dockerhub-credentials',
                        usernameVariable: 'DOCKERHUB_USER',
                        passwordVariable: 'DOCKERHUB_TOKEN'
                    )
                ]) {
                    sh '''
                        set -eu

                        echo "$DOCKERHUB_TOKEN" | docker login \
                            -u "$DOCKERHUB_USER" \
                            --password-stdin

                        docker tag \
                            "$IMAGE_NAME:$IMAGE_TAG" \
                            "$DOCKERHUB_USER/$IMAGE_NAME:$IMAGE_TAG"

                        docker push \
                            "$DOCKERHUB_USER/$IMAGE_NAME:$IMAGE_TAG"

                        docker logout
                    '''
                }
            }
        }
        stage('Deploy') {
            steps {
                echo 'Both test stages passed. Deploying portal...'

                sh '''
                    set -eu

                    IMAGE_TAG="$IMAGE_TAG" \
                    docker compose -p csc418-midterm up -d \
                        --no-build \
                        portal

                    docker compose -p csc418-midterm ps
                '''
            }
        }
    }

    post {

        always {

            junit(
                testResults: 'test-results/*.xml',
                allowEmptyResults: true
            )

            archiveArtifacts(
                artifacts: 'test-results/*.xml',
                allowEmptyArchive: true
            )
        }

        success {
            echo 'Pipeline completed successfully.'
        }

        failure {
            echo 'Pipeline failed. Deployment was not performed.'
        }
    }
}
