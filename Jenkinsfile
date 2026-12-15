pipeline {
    agent any

    parameters {
        booleanParam(name: 'PUSH_IMAGES', defaultValue: true, description: 'Push built images to Docker registry')
        string(name: 'REMOTE_DIR', defaultValue: '/home/ubuntu/ToDo-App', description: 'Target directory on EC2 instance')
    }

    environment {
        BACKEND_IMAGE  = 'pern-todo-backend'
        FRONTEND_IMAGE = 'pern-todo-frontend'
        IMAGE_TAG      = "${env.BUILD_NUMBER}"
        DOCKER_CREDS   = 'docker-credentials'
        EC2_HOST_CRED  = 'ec2-host'
        EC2_SSH_CRED   = 'ec2-ssh-key'
    }

    stages {
        stage('🔌 Verify EC2 SSH Connection') {
            steps {
                withCredentials([
                    string(credentialsId: env.EC2_HOST_CRED, variable: 'EC2_HOST'),
                    sshUserPrivateKey(credentialsId: env.EC2_SSH_CRED, keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')
                ]) {
                    sh '''
                        ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no -o ConnectTimeout=10 "${SSH_USER}@${EC2_HOST}" \
                        "echo 'Connected to EC2:' \$(hostname) && uptime"
                    '''
                }
            }
        }

        stage('🛠️ Ensure Docker on EC2') {
            steps {
                withCredentials([
                    string(credentialsId: env.EC2_HOST_CRED, variable: 'EC2_HOST'),
                    sshUserPrivateKey(credentialsId: env.EC2_SSH_CRED, keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')
                ]) {
                    sh '''
                        ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "${SSH_USER}@${EC2_HOST}" '
                            if ! command -v docker >/dev/null 2>&1; then
                                curl -fsSL https://get.docker.com | sudo sh
                                sudo usermod -aG docker "$USER"
                            fi
                            sudo systemctl enable --now docker
                            docker --version
                            docker compose version
                        '
                    '''
                }
            }
        }

        stage('📥 Checkout Code') {
            steps {
                checkout scm
            }
        }

        stage('🔨 Build & Push Backend Image') {
            steps {
                sh "docker build -t ${BACKEND_IMAGE}:${IMAGE_TAG} -t ${BACKEND_IMAGE}:latest ./backend"
                script {
                    if (params.PUSH_IMAGES) {
                        withCredentials([usernamePassword(credentialsId: env.DOCKER_CREDS, usernameVariable: 'DOCKER_USER', passwordVariable: 'DOCKER_PASS')]) {
                            sh 'echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin'
                            sh "docker tag ${BACKEND_IMAGE}:${IMAGE_TAG} ${DOCKER_USER}/${BACKEND_IMAGE}:${IMAGE_TAG}"
                            sh "docker tag ${BACKEND_IMAGE}:latest ${DOCKER_USER}/${BACKEND_IMAGE}:latest"
                            sh "docker push ${DOCKER_USER}/${BACKEND_IMAGE}:${IMAGE_TAG}"
                            sh "docker push ${DOCKER_USER}/${BACKEND_IMAGE}:latest"
                        }
                    }
                }
            }
        }

        stage('🎨 Build & Push Frontend Image') {
            steps {
                sh "docker build -t ${FRONTEND_IMAGE}:${IMAGE_TAG} -t ${FRONTEND_IMAGE}:latest ./frontend"
                script {
                    if (params.PUSH_IMAGES) {
                        withCredentials([usernamePassword(credentialsId: env.DOCKER_CREDS, usernameVariable: 'DOCKER_USER', passwordVariable: 'DOCKER_PASS')]) {
                            sh 'echo "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin'
                            sh "docker tag ${FRONTEND_IMAGE}:${IMAGE_TAG} ${DOCKER_USER}/${FRONTEND_IMAGE}:${IMAGE_TAG}"
                            sh "docker tag ${FRONTEND_IMAGE}:latest ${DOCKER_USER}/${FRONTEND_IMAGE}:latest"
                            sh "docker push ${DOCKER_USER}/${FRONTEND_IMAGE}:${IMAGE_TAG}"
                            sh "docker push ${DOCKER_USER}/${FRONTEND_IMAGE}:latest"
                        }
                    }
                }
            }
        }

        stage('📁 Copy Config to EC2') {
            steps {
                withCredentials([
                    string(credentialsId: env.EC2_HOST_CRED, variable: 'EC2_HOST'),
                    sshUserPrivateKey(credentialsId: env.EC2_SSH_CRED, keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')
                ]) {
                    sh '''
                        tar czf - --exclude=node_modules --exclude=.git . | \
                        ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "${SSH_USER}@${EC2_HOST}" \
                        "mkdir -p '${REMOTE_DIR}' && tar xzf - -C '${REMOTE_DIR}'"
                    '''
                }
            }
        }

        stage('🚀 Deploy to EC2') {
            steps {
                withCredentials([
                    string(credentialsId: env.EC2_HOST_CRED, variable: 'EC2_HOST'),
                    sshUserPrivateKey(credentialsId: env.EC2_SSH_CRED, keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')
                ]) {
                    sh '''
                        ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "${SSH_USER}@${EC2_HOST}" \
                        "cd '${REMOTE_DIR}' && docker compose up -d --build --remove-orphans"
                    '''
                }
            }
        }

        stage('🩺 Post-Deploy Smoke Test') {
            steps {
                withCredentials([
                    string(credentialsId: env.EC2_HOST_CRED, variable: 'EC2_HOST'),
                    sshUserPrivateKey(credentialsId: env.EC2_SSH_CRED, keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')
                ]) {
                    sh '''
                        ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no "${SSH_USER}@${EC2_HOST}" '
                            cd "'"${REMOTE_DIR}"'"
                            docker compose ps
                            sleep 5
                            curl -fsS http://localhost:3000 >/dev/null
                            curl -fsS http://localhost:5000/todos >/dev/null
                            echo "Smoke test passed: frontend (3000) and backend (5000) are healthy."
                        '
                    '''
                }
            }
        }
    }

    post {
        always {
            sh 'docker image prune -f || true'
        }
        success {
            echo "Pipeline succeeded for build #${env.BUILD_NUMBER}"
        }
        failure {
            echo "Pipeline failed for build #${env.BUILD_NUMBER}"
        }
    }
}
