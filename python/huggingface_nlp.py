#!/usr/bin/env python3
"""
HuggingFace NLP Script for Document Understanding & Product Descriptions
Uses transformer models for advanced NLP tasks
"""

import sys
import json
import argparse
from pathlib import Path

try:
    from transformers import pipeline, AutoTokenizer, AutoModelForTokenClassification
    from transformers import AutoModelForSeq2SeqLM, AutoModelForQuestionAnswering
    import torch
except ImportError as e:
    print(json.dumps({"error": f"Missing dependency: {str(e)}"}), file=sys.stderr)
    sys.exit(1)


class NLPProcessor:
    def __init__(self, cache_dir=None):
        """
        Initialize NLP processor with HuggingFace models
        
        Args:
            cache_dir: Directory to cache downloaded models
        """
        import os
        self.cache_dir = cache_dir or Path.home() / '.cache' / 'huggingface'
        # Set HF_HOME environment variable for model caching
        os.environ['HF_HOME'] = str(self.cache_dir)
        self.pipelines = {}
        
        # Check if GPU is available
        self.device = 0 if torch.cuda.is_available() else -1
    
    def get_pipeline(self, task, model=None):
        """
        Get or create pipeline for specific task
        """
        key = f"{task}_{model}" if model else task
        
        if key not in self.pipelines:
            try:
                if model:
                    self.pipelines[key] = pipeline(
                        task, 
                        model=model, 
                        device=self.device
                    )
                else:
                    self.pipelines[key] = pipeline(
                        task, 
                        device=self.device
                    )
            except Exception as e:
                raise Exception(f"Failed to load pipeline for {task}: {str(e)}")
        
        return self.pipelines[key]
    
    def extract_entities(self, text, model=None, aggregation_strategy='simple'):
        """
        Extract named entities from text
        """
        ner_pipeline = self.get_pipeline('ner', model)
        
        entities = ner_pipeline(
            text,
            aggregation_strategy=aggregation_strategy
        )
        
        return entities
    
    def classify_text(self, text, candidate_labels, model=None):
        """
        Zero-shot text classification
        """
        classifier = self.get_pipeline('zero-shot-classification', model)
        
        result = classifier(
            text,
            candidate_labels=candidate_labels,
            multi_label=False
        )
        
        return result
    
    def generate_text(self, prompt, model=None, max_length=200, temperature=0.7, top_p=0.9):
        """
        Generate text from prompt
        """
        generator = self.get_pipeline('text-generation', model)
        
        result = generator(
            prompt,
            max_length=max_length,
            temperature=temperature,
            top_p=top_p,
            num_return_sequences=1,
            truncation=True
        )
        
        return result
    
    def summarize_text(self, text, model=None, max_length=150, min_length=50):
        """
        Summarize long text
        """
        summarizer = self.get_pipeline('summarization', model)
        
        # Truncate if too long (most models have 512 token limit)
        max_input_length = 1024
        if len(text.split()) > max_input_length:
            text = ' '.join(text.split()[:max_input_length])
        
        result = summarizer(
            text,
            max_length=max_length,
            min_length=min_length,
            do_sample=False
        )
        
        return result
    
    def translate_text(self, text, model=None, src_lang='en', tgt_lang='hi'):
        """
        Translate text between languages
        """
        translator = self.get_pipeline('translation', model)
        
        result = translator(text)
        
        return result
    
    def answer_question(self, context, question, model=None):
        """
        Answer question based on context
        """
        qa_pipeline = self.get_pipeline('question-answering', model)
        
        result = qa_pipeline(
            question=question,
            context=context
        )
        
        return result
    
    def analyze_sentiment(self, text, model=None):
        """
        Analyze sentiment of text
        """
        sentiment_analyzer = self.get_pipeline('sentiment-analysis', model)
        
        result = sentiment_analyzer(text)
        
        return result
    
    def fill_mask(self, text, model=None):
        """
        Fill masked tokens in text
        Useful for text completion and suggestions
        """
        fill_mask_pipeline = self.get_pipeline('fill-mask', model)
        
        result = fill_mask_pipeline(text)
        
        return result


def process_task(params):
    """
    Process NLP task based on parameters
    """
    processor = NLPProcessor()
    
    task = params.get('task')
    
    if task == 'ner':
        return processor.extract_entities(
            params['text'],
            model=params.get('model'),
            aggregation_strategy=params.get('aggregation_strategy', 'simple')
        )
    
    elif task == 'zero-shot-classification':
        return processor.classify_text(
            params['text'],
            params['candidate_labels'],
            model=params.get('model')
        )
    
    elif task == 'text-generation':
        return processor.generate_text(
            params['prompt'],
            model=params.get('model'),
            max_length=params.get('max_length', 200),
            temperature=params.get('temperature', 0.7),
            top_p=params.get('top_p', 0.9)
        )
    
    elif task == 'summarization':
        return processor.summarize_text(
            params['text'],
            model=params.get('model'),
            max_length=params.get('max_length', 150),
            min_length=params.get('min_length', 50)
        )
    
    elif task == 'translation':
        return processor.translate_text(
            params['text'],
            model=params.get('model'),
            src_lang=params.get('src_lang', 'en'),
            tgt_lang=params.get('tgt_lang', 'hi')
        )
    
    elif task == 'question-answering':
        return processor.answer_question(
            params['context'],
            params['question'],
            model=params.get('model')
        )
    
    elif task == 'sentiment-analysis':
        return processor.analyze_sentiment(
            params['text'],
            model=params.get('model')
        )
    
    elif task == 'fill-mask':
        return processor.fill_mask(
            params['text'],
            model=params.get('model')
        )
    
    else:
        raise ValueError(f"Unknown task: {task}")


def main():
    parser = argparse.ArgumentParser(description='HuggingFace NLP Processing')
    parser.add_argument('--params', required=True, help='Path to parameters JSON file')
    
    args = parser.parse_args()
    
    try:
        # Load parameters
        with open(args.params, 'r') as f:
            params = json.load(f)
        
        # Process task
        result = process_task(params)
        
        # Output result as JSON
        print(json.dumps(result))
        
        return 0
        
    except Exception as e:
        print(json.dumps({"error": str(e)}), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
