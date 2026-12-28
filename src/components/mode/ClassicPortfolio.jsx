import React from "react";
import CustomCursor from "../common/CustomCursor";
import Header from "../header/Header";
import Home from "../home/Home";
import About from "../about/About";
import Skills from "../skills/Skills";
import Projects from "../projects/Projects";
import Qualification from "../qualification/Qualification";
import Contact from "../contact/Contact";
import Footer from "../footer/Footer";

const ClassicPortfolio = () => (
  <>
    <CustomCursor />
    <Header />
    <main className="pb-14 md:pb-0">
      <Home />
      <About />
      <Skills />
      <Projects />
      <Qualification />
      <Contact />
    </main>
    <Footer />
  </>
);

export default ClassicPortfolio;
