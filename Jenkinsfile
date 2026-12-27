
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
                    docker build -t "$IMAGE_NAME:$IMAGE_TAG" .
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
                echo 'Deploying portal with health verification...'

                sh '''
                    set -eu

                    echo "Starting portal..."

                    IMAGE_TAG="$IMAGE_TAG" \
                    docker compose -p csc418-midterm up -d \
                        --no-build \
                        portal

                    echo "Waiting for portal to become healthy..."

                    attempt=0
                    status=""

                    while [ "$attempt" -lt 30 ]; do
                        status=$(docker inspect \
                            --format='{{.State.Health.Status}}' \
                            assignment-portal 2>/dev/null || true)

                        echo "Health status: $status"

                        if [ "$status" = "healthy" ]; then
                            break
                        fi

                        if [ "$status" = "unhealthy" ]; then
                            echo "Portal is unhealthy!"
                            docker logs assignment-portal
                            exit 1
                        fi

                        attempt=$((attempt + 1))
                        sleep 3
                    done

                    if [ "$status" != "healthy" ]; then
                        echo "Portal did not become healthy in time."
                        docker logs assignment-portal
                        exit 1
                    fi

                    echo "Performing HTTP verification..."

                    docker exec assignment-portal node -e "
                        require('http').get(
                            'http://127.0.0.1:3000/',
                            (response) => {
                                console.log('HTTP status:', response.statusCode);
                                process.exit(response.statusCode === 200 ? 0 : 1);
                            }
                        ).on('error', (error) => {
                            console.error(error);
                            process.exit(1);
                        });
                    "

                    echo "Deployment health verification successful!"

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
            echo 'Pipeline failed. Check the failed stage and console output.'
        }
    }
}
