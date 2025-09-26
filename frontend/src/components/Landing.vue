<script setup>
import { ref } from 'vue'
import Login from './Login.vue'
import SignUp from './SignUp.vue'

const activeTab = ref('login')
const currentSlide = ref(0)

const slides = [
  {
    title: 'Gain Insights',
    description: 'Visual dashboards help managers monitor productivity trends.',
    image: 'https://cdn.prod.website-files.com/60c76f07dc83db305171350c/6762de083751c3b3ba54df40_Jira%20Timeline_%20A%20Comprehensive%20Guide%20to%20Project%20Timelines.png'
  },
  {
    title: 'Boost Team Productivity',
    description: 'Automated reminders and smart scheduling keep everyone on track, reducing missed deadlines and bottlenecks.',
    image: 'https://cdn.prod.website-files.com/60c76f07dc83db305171350c/6821ec3901d148693ca9034e_Time%20Tracking%20Best%20Practices%20for%20Efficient%20Team%20Management.png'
  },
  {
    title: 'Collaborate Easily',
    description: 'Manage tasks, roles, and employees with one platform.',
    image: 'https://cdn.prod.website-files.com/60c76f07dc83db305171350c/67c07cc7aebfc58f5b54592c_Jira%20Project%20Management_%20Tips%20and%20Best%20Practices%20for%20Success.png'
  }
]

// auto-slide every 5s
setInterval(() => {
  currentSlide.value = (currentSlide.value + 1) % slides.length
}, 5000)
</script>

<template>
  <div class="landing-container">
    <!-- LEFT: Carousel -->
    <div class="carousel">
      <div class="slides-container">
        <div class="slide" v-for="(slide, index) in slides" :key="index" :class="{ active: currentSlide === index }">
          <img :src="slide.image" :alt="slide.title" />
          <h2>{{ slide.title }}</h2>
          <p>{{ slide.description }}</p>
        </div>
      </div>

      <!-- indicators -->
      <div class="indicators">
        <span v-for="(slide, index) in slides" :key="index" :class="{ active: currentSlide === index }"
          @click="currentSlide = index"></span>
      </div>
    </div>

    <!-- RIGHT: Login/Signup -->
    <div class="auth-container">
      <h1>Welcome to Smart Task Management</h1>
      <p class="subtitle">Organize, collaborate, and boost productivity.</p>

      <!-- <div class="tabs">
        <button :class="{ active: activeTab === 'login' }" @click="activeTab = 'login'">
          Login
        </button>
        <button :class="{ active: activeTab === 'signup' }" @click="activeTab = 'signup'">
          Sign Up
        </button>
      </div> -->

      <div class="form-area">
        <Login v-if="activeTab === 'login'" @switchTab="activeTab = $event" />
        <SignUp v-else @switchTab="activeTab = $event" />
      </div>

    </div>
  </div>
</template>

<style scoped>
/* Fullscreen container */
.landing-container {
  display: flex;
  width: 100vw;
  height: 100vh;
  background: #f9f9fb;
  overflow: hidden;
}

/* Left side: carousel */
.carousel {
  flex: 1;
  background: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 2rem;
  min-width: 50%;
  position: relative;
}

.slides-container {
  position: relative;
  width: 100%;
  max-width: 500px;
  min-height: 350px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.slide {
  position: absolute;
  width: 100%;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.5s ease, visibility 0.5s ease;
}

.slide.active {
  opacity: 1;
  visibility: visible;
}

.slide img {
  max-width: 100%;
  height: auto;
  margin-bottom: 1rem;
}

.indicators {
  margin-top: 1rem;
}

.indicators span {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin: 0 5px;
  border-radius: 50%;
  background: #bbb;
  cursor: pointer;
}

.indicators span.active {
  background: #000;
}

/* Right side: login/signup */
.auth-container {
  flex: 1.2;
  background: #f5f5f5;
  padding: 2rem 2.5rem;
  /* smaller padding */
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
}

/* Compact heading section */
.auth-container h1 {
  font-size: 1.5rem;
  /* smaller font */
  margin-bottom: 0.15rem;
  /* tighter spacing */
}

.auth-container .subtitle {
  color: #666;
  font-size: 0.9rem;
  margin-bottom: 1rem;
  /* less gap */
}

/* Tabs */
.tabs {
  display: flex;
  margin-bottom: 0.75rem;
  /* reduce spacing */
}

.tabs button {
  flex: 1;
  padding: 0.5rem;
  /* slimmer buttons */
  font-weight: bold;
  border: none;
  cursor: pointer;
  background: #eaeaea;
  font-size: 0.9rem;
}

.tabs button.active {
  background: #000;
  color: #fff;
}

/* Form area */
.form-area {
  background: transparent;
  padding: 0;
  border-radius: 0;
  box-shadow: none;
  width: 100%
}
</style>
